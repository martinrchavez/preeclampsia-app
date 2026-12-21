# Preeclampsia AI — resident education
A responsive independent educational prototype for OB/GYN learners. Includes scripted fictional patient simulations, searchable curated ACOG/SMFM source notes, and direct/Socratic AI tutoring with optional simulated case context.

## Deployment
Netlify serves the static files and the `resident-chat` function. Set the existing server-only `RESIDENT_OPENAI_API_KEY` and `RESIDENT_CHAT_ACCESS_CODE` variables; optional `OPENAI_MODEL`. Never commit credentials. The existing direct OpenAI Responses integration is retained. Chat requires a code; static cases and source notes work without AI. The function validates requests, caps output, applies best-effort per-instance rate limiting and uses `store: false` for responses. This setting does not itself establish a privacy compliance guarantee.

## Limitations
Do not enter real patient information. Not for clinical decision support or triage. Faculty validation is pending. Source notes are short paraphrases checked against linked publications on December 20, 2026; not full-document retrieval or live guideline updates. Source badges indicate notes supplied to the model, not verification of the AI answer. Simulation outcomes and scores are temporary, scripted, and formative. The earlier clinical algorithms, calculators, dosing tables and quizzes are preserved in Git history, but withheld from the current public page pending clinical review.
