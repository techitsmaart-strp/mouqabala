# Mouqabala

Interview simulator for Moroccan students: Campus France interview (French) and US F-1 visa interview (English), with an animated virtual interviewer, voice answers, and coaching in Darija (hint, example answer built only from the candidate's own profile, retry), then a scored report.

- Static site built with Vite and TypeScript, served by Cloudflare Pages.
- `functions/api/officer.ts`: Pages Function that calls the Gemini API. Needs the secret `GEMINI_API_KEY` (optional `GEMINI_MODEL`). Without the key, the app runs in "mode essentiel" with a deterministic offline coach.
- Camera preview stays local, never uploaded. Profile is stored only in the browser.
- Independent training tool, not affiliated with Campus France, any embassy or the US Department of State.

```
npm install
npm test
npm run build
npx wrangler pages dev dist   # local, with functions
```

Put local secrets in `.dev.vars` (never committed).
