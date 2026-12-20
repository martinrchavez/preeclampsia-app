# Preeclampsia Clinical Reference — resident chat setup

The resident site (index.html) has two learning modes:
- **Live AI tutor:** sends fictional educational questions to the same-origin Netlify function `/.netlify/functions/resident-chat`, which calls Anthropic from the server.
- **Official reference finder:** keyword-matches against official source links in the browser. It does not call an AI API or generate a clinical answer. If live AI is unavailable, the chat also offers these links.

## Enable live AI on Netlify

1. Use a Netlify site linked to this repository, with the publish directory set to the root and the functions directory set to `netlify/functions`. Use a supported Node.js 22+ runtime (native fetch required). GitHub Pages alone cannot execute a server-side Netlify function.
2. In Netlify site configuration (Environment variables), set these secret values for the **Functions** scope and the intended deploy context (production, deploy previews or branch deploys). Do not commit them or paste them into the browser console.
   - `ANTHROPIC_API_KEY`: your existing valid Anthropic API key.
   - `RESIDENT_CHAT_ACCESS_CODE`: a strong random shared access code (at least 12 characters, maximum 256), distributed privately to authorized residents. This is a separate code, never the API key.
   - Optional: `ANTHROPIC_MODEL`: a model ID your Anthropic account supports. Default: `claude-sonnet-5-5`.
3. Deploy the branch preview. Open AI Consult, enter the resident access code, and submit a synthetic educational question. Verify a response. Verify that a wrong access code is rejected and that Reference finder works without a code. Merge only after review.
4. If live AI shows a configuration error, confirm the key, model availability, billing, environment variable scope and deploy context in Netlify, then redeploy.

## Safety and operational limitations

- This is a prototype learning tool, not a clinical decision-support service. AI has no guideline retrieval or independent verification. No real patient details or PHI should be entered; provider data use and retention are governed by the provider/account agreement. Reference finder sends no question text to the provider; opening an official link visits that site.
- The access code is shared, not individual authentication. It is kept in the page only until it is cleared/changed; rotate it if disclosed. In-memory limits are best effort per serverless instance. Use approved authentication, durable usage limits, budget alerts, institution-approved data handling and faculty clinical review before institutional rollout.
- The separate legacy patient-facing function (`netlify/functions/chat.js`) and old page were not changed. Review their access controls, privacy and data retention independently. The clinical algorithms, dosing tables, quiz and risk calculator on the resident page are unchanged and have outstanding clinical/educational validation issues.
- Neither API credentials nor paid requests are needed to run the offline tests below. A real deployed preview with valid credentials must still be tested.

## Test

```sh
node --test tests/*.test.cjs
```

Tests mock the AI provider and cover configuration, access control, input validation, request formatting, errors, best-effort limiting, reference mode, safe text rendering and concurrent request prevention.
