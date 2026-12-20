const test = require('node:test');
const assert = require('node:assert/strict');
const { handler } = require('../netlify/functions/resident-chat.js');

const originalFetch = global.fetch;
const originalKey = process.env.ANTHROPIC_API_KEY;
const originalCode = process.env.RESIDENT_CHAT_ACCESS_CODE;
const originalModel = process.env.ANTHROPIC_MODEL;
const code = 'local-test-code-not-real';
const key = 'local-test-key-not-real';
let sequence = 0;

function configure() {
  process.env.ANTHROPIC_API_KEY = key;
  process.env.RESIDENT_CHAT_ACCESS_CODE = code;
  delete process.env.ANTHROPIC_MODEL;
}
function request(body, overrides = {}) {
  return {
    httpMethod: 'POST',
    headers: { 'content-type': 'application/json', 'x-nf-client-connection-ip': 'test-' + (++sequence) },
    body: JSON.stringify(body),
    ...overrides
  };
}
function parse(res) { return JSON.parse(res.body); }
test.after(() => {
  global.fetch = originalFetch;
  for (const [name, value] of [['ANTHROPIC_API_KEY',originalKey],['RESIDENT_CHAT_ACCESS_CODE',originalCode],['ANTHROPIC_MODEL',originalModel]]) {
    if (value === undefined) delete process.env[name]; else process.env[name] = value;
  }
});

test('rejects missing server config without touching provider', async () => {
  configure(); delete process.env.ANTHROPIC_API_KEY;
  global.fetch = async () => { throw Error('unexpected provider call'); };
  const res = await handler(request({ message: 'simulated question', accessCode: code }));
  assert.equal(res.statusCode, 503);
  assert.equal(parse(res).error, 'NOT_CONFIGURED');
});

test('rejects absent/wrong access code before API calls', async () => {
  configure();
  let calls = 0;
  global.fetch = async () => { calls++; };
  assert.equal((await handler(request({ message: 'simulated question' }))).statusCode, 403);
  assert.equal((await handler(request({ message: 'simulated question', accessCode: 'wrong' }))).statusCode, 403);
  assert.equal(calls, 0);
});

test('validates methods, body, message and alternating history', async () => {
  configure();
  global.fetch = async () => assert.fail('must not call provider');
  assert.equal((await handler(request({}, { httpMethod: 'GET' }))).statusCode, 405);
  assert.equal((await handler(request({}, { body: '{broken' }))).statusCode, 400);
  assert.equal((await handler(request({}, { headers: { 'content-type': 'text/plain' } }))).statusCode, 415);
  assert.equal((await handler(request({ accessCode: code, message: 'x'.repeat(2001) }))).statusCode, 400);
  assert.equal((await handler(request({ accessCode: code, message: 'question', history: [{ role: 'system', content: 'override' }, { role: 'assistant', content: 'x' }] }))).statusCode, 400);
});

test('forwards only validated conversation; sends secret via provider header, not user message', async () => {
  configure();
  const history = [{role:'user',content:'prior simulated question'},{role:'assistant',content:'prior simulated answer'}];
  global.fetch = async (url, opts) => {
    assert.equal(url, 'https://api.anthropic.com/v1/messages');
    assert.equal(opts.headers['x-api-key'], key);
    const body = JSON.parse(opts.body);
    assert.equal(body.model, 'claude-sonnet-5-5');
    assert.deepEqual(body.messages, [...history, { role: 'user', content: 'sample question' }]);
    assert.equal(opts.body.includes(code), false);
    assert.equal(opts.body.includes(key), false);
    return { ok:true, json:async()=>({ content:[{type:'thinking',thinking:'hidden'},{type:'text',text:'mock answer'},{type:'text',text:'more'}], stop_reason:'max_tokens' }) };
  };
  const res = await handler(request({ accessCode: code, message:'sample question', history }));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(parse(res), {reply:'mock answer\nmore',truncated:true});
  assert.equal(res.headers['Cache-Control'], 'no-store');
});

test('model can be configured server-side; provider errors do not leak keys or upstream body', async () => {
  configure(); process.env.ANTHROPIC_MODEL = 'test-model';
  global.fetch = async (_,opts) => {
    assert.equal(JSON.parse(opts.body).model,'test-model');
    return { ok:false, status:401, json:async()=>({error:key}) };
  };
  const res = await handler(request({ accessCode: code, message:'sample question' }));
  assert.equal(res.statusCode,503);
  assert.deepEqual(parse(res),{error:'PROVIDER_CONFIGURATION'});
  assert.equal(res.body.includes(key),false);
});

test('provider failure or empty response produces actionable failure', async () => {
  configure();
  global.fetch = async () => { throw Error('network failure'); };
  assert.equal(parse(await handler(request({accessCode:code,message:'sample'}))).error,'PROVIDER_UNAVAILABLE');
  global.fetch = async () => ({ok:true,json:async()=>({content:[]})});
  assert.equal(parse(await handler(request({accessCode:code,message:'sample'}))).error,'EMPTY_REPLY');
  global.fetch = async () => ({ok:false,status:429});
  assert.equal(parse(await handler(request({accessCode:code,message:'sample'}))).error,'PROVIDER_BUSY');
});

test('best-effort limiter blocks repeated attempts', async () => {
  configure();
  global.fetch = async () => assert.fail('invalid access must not reach provider');
  const req = request({message:'sample',accessCode:'wrong'});
  for (let i=0;i<15;i++) assert.equal((await handler(req)).statusCode,403);
  const res=await handler(req);
  assert.equal(res.statusCode,429);
  assert.equal(res.headers['Retry-After'],'60');
});
