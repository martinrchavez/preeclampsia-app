const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function setup(fetchFn) {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  const elements = new Map();
  const node = (tag = 'div') => ({
    tag, children: [], style: {}, value: '', disabled: false, textContent: '',
    classList: { add(){}, remove(){}, toggle(){} },
    appendChild(child){this.children.push(child);}, replaceChildren(){this.children=[];},
    addEventListener(){}, focus(){},
    set innerHTML(_value) { throw Error('Unexpected HTML insertion'); }
  });
  const doc = {
    getElementById(id) { if (!elements.has(id)) elements.set(id,node()); return elements.get(id); },
    createElement: tag => node(tag),
    createTextNode: value => ({tag:'#text',textContent:value}),
    querySelectorAll: () => []
  };
  const context = vm.createContext({ document: doc, fetch: fetchFn, AbortSignal, console });
  vm.runInContext(script, context);
  const $ = id => doc.getElementById(id);
  const run = code => vm.runInContext(code, context);
  const messages = () => $('chatMessages').children;
  const all = (n) => [n, ...(n.children || []).flatMap(all)];
  return { $, run, messages, all };
}

test('reference mode works with no code, API request, or AI response', async () => {
  const { $,run,messages,all } = setup(async () => assert.fail('Reference mode must not use fetch'));
  $('chatMode').value = 'references';
  $('chatInput').value = 'aspirin criteria';
  await run('sendMsg()');
  assert.equal(messages().length,2);
  const links=all(messages()[1]).filter(node=>node.tag==='a');
  assert.ok(links.some(node=>node.href.includes('low-dose-aspirin-use')));
});

test('live API uses only same-origin endpoint and safely renders simulated user/provider markup', async () => {
  const question = '<img src=x onerror=alert(1)>';
  const answer = '<script>simulated markup</script>';
  const { $,run,messages,all } = setup(async (url, opts) => {
    assert.equal(url,'/.netlify/functions/resident-chat');
    assert.equal(JSON.parse(opts.body).message,question);
    assert.equal(JSON.parse(opts.body).accessCode,'test-access');
    return {ok:true,json:async()=>({reply:answer,truncated:false})};
  });
  $('chatMode').value='ai';
  $('chatAccessCode').value='test-access';
  $('chatInput').value=question;
  await run('sendMsg()');
  assert.equal(messages().length,2);
  assert.ok(all(messages()[0]).some(node=>node.tag==='#text' && node.textContent===question));
  assert.ok(all(messages()[1]).some(node=>node.tag==='#text' && node.textContent===answer));
  assert.equal($('sendBtn').disabled,false);
  assert.equal(run('history.length'),2);
  run('clearChat()');
  assert.equal(run('history.length'),0);
  assert.equal($('chatAccessCode').value,'');
});

test('server authentication/config errors offer official references and permit retries', async () => {
  const { $,run,messages,all } = setup(async()=>({ok:false,json:async()=>({error:'NOT_CONFIGURED'})}));
  $('chatMode').value='ai';
  $('chatAccessCode').value='test-access';
  $('chatInput').value='severe hypertension';
  await run('sendMsg()');
  assert.ok($('chatStatus').textContent.includes('not configured'));
  assert.ok(all(messages()[1]).some(node=>node.tag==='a'));
  assert.equal($('sendBtn').disabled,false);
  assert.equal(run('history.length'),0);
});

test('a second click cannot start concurrent API requests', async () => {
  let release;
  let calls=0;
  const { $,run }=setup(async()=>{calls++;await new Promise(resolve=>{release=resolve});return {ok:true,json:async()=>({reply:'mock answer'})};});
  $('chatMode').value='ai'; $('chatAccessCode').value='test-access';
  $('chatInput').value='one';
  const first=run('sendMsg()');
  $('chatInput').value='two';
  await run('sendMsg()');
  release();
  await first;
  assert.equal(calls,1);
});
