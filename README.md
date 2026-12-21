# Preeclampsia Clinical Reference — resident chat setup

The resident site (index.html) has two learning modes:
- **Live AI tutor:** sends fictional educational questions to the same-origin Netlify function `/.netlify/functions/resident-chat`, which calls GPT directly through the OpenAI API from the server.
- **Official reference finder:** keyword-matches against official source links in the browser. It does not call an AI API or generate a clinical answer. If live AI is unavailable, the chat also offers these links.

## Enable live AI on Netlify

1. Use a Netlify site linked to this repository, with the publish directory set to the root and the functions directory set to `netlify/functions`. Use a supported Node.js 22+ runtime. GitHub Pages alone cannot execute a server-side Netlify function.
2. In Netlify site configuration (Environment variables), set the access code and API key as secrets for the **Functions** scope and the intended deploy context (production, deploy previews or branch deploys). Do not commit them or paste them into the browser console.
   - `RESIDENT_CHAT_ACCESS_CODE`: a strong random shared access code (at least 12 characters, maximum 256), distributed privately to authorized residents. This is a separate code, never the API key.
   - `RESIDENT_OPENAI_API_KEY`: a dedicated OpenAI project API key created at https://platform.openai.com/api-keys, stored only in Netlify as a secret. Do not use it as the resident code.
   - Optional: `OPENAI_MODEL`: an OpenAI Responses API model ID compatible with reasoning effort none. Default: `gpt-6-luna`.
   - This configuration bypasses Netlify AI Gateway and explicitly uses https://api.openai.com/v1. OpenAI API billing is separate from ChatGPT.
3. Deploy the private site. Open AI Consult, enter the resident access code, and submit a synthetic educational question. Verify a response. Verify that a wrong access code is rejected and that Reference finder works without a code. Keep private until faculty and privacy review.
4. If live AI shows a configuration error, confirm the OpenAI project API key, API billing, model access, environment variable scope and deploy context in Netlify, then redeploy.

## Safety and operational limitations

- This is a prototype learning tool, not a clinical decision-support service. AI has no guideline retrieval or independent verification. No real patient details or PHI should be entered; provider data use and retention are governed by the provider/account agreement. Reference finder sends no question text to the provider; opening an official link visits that site.
- The access code is shared, not individual authentication. It is kept in the page only until it is cleared/changed; rotate it if disclosed. In-memory limits are best effort per serverless instance. Use approved authentication, durable usage limits, budget alerts, institution-approved data handling and faculty clinical review before institutional rollout.
- The legacy patient-facing function and page are intentionally excluded from this resident-only copy. Review their access controls, privacy and data retention independently. The clinical algorithms, dosing tables, quiz and risk calculator on the resident page are unchanged and have outstanding clinical/educational validation issues.
- Live requests use Netlify function resources and are billed by OpenAI separately. Set usage alerts and project limits. Keep the project private during testing. No real patient information.

## Test

Run synthetic educational questions, verify wrong-code rejection, and verify the no-API reference finder. Use no patient identifiers.
