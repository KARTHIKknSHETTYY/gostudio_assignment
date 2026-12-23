# Imagine Studio

Imagine Studio turns short prompts into images, then lets users refine a result in the same conversation. The Next.js server uses the official fal Agent SDK from `@fal-ai/client@1.11.0-alpha.4`.

## Run locally

Use Node.js 22.22 or later. Install dependencies with `npm ci` and create an ignored `.env.local` next to `package.json`.

```env
FAL_KEY=your_assignment_key
REVIEWER_LOGIN_ID=reviewer
REVIEWER_PASSWORD=replace_with_a_strong_unique_password
```

Run `npm run dev`, open http://127.0.0.1:3000, and enter the reviewer credentials on the sign-in page. Start with a sample or enter a short image brief. Review any question or approval from fal. Select **Edit this image** on a result to request a specific change. Image generation may use credits. Video belongs to Version 2.

The app signs reviewer sessions with `FAL_KEY` by default. Set a separate random `REVIEWER_SESSION_SECRET` if you want login to work independently of the fal key.

## How it works

1. The browser sends a brief to `app/api/agent/route.ts`. The route checks the login and origin before using the server-only key.
2. `lib/agent.ts` creates the response with a command ID, then streams snapshots of that same response. It requests review before generation.
3. The chat displays approvals, clarification questions, and image outputs. A reply resumes the existing response. Edits pass the original image’s fal artifact ID and conversation ID. **Resume response** reconnects after an interruption without starting a new job.

The image flow prefers FLUX Schnell for new images through structured SDK settings. For edits, fal selects a compatible model from the catalog available to the assignment key. The app sends the user's creative brief as entered, and the key’s endpoint restrictions enforce the approved catalog. Chat history lasts until a refresh.

## Deploy on Vercel

Import this repository as a Next.js project and set all three environment variables in **Settings → Environment Variables** for Production. Use a unique reviewer password and a server-side `FAL_KEY`. Deploy over HTTPS. Verify that an unauthenticated visit challenges for credentials, that the correct credentials open the app, and that the API rejects unauthenticated calls. Share the production URL, reviewer login ID, and reviewer password privately with GoStudio. [Vercel environment variables](https://vercel.com/docs/environment-variables)

## Demo outline

Record one real workflow on the hosted app. Sign in without showing the credentials, use a brief like “A studio photo of a blue ceramic mug on a sandstone stand,” show the review step and the rendered image, then request a warmer background. Explain why Version 1 prioritizes short prompts, progress, and a single edit over video and saved projects. Share the recording link alongside the hosted URL and reviewer credentials.

## Checks and references

```sh
npm test
npm run lint
npm run build
```

Tests use simulated SDK responses and consume no credits.

- [Quickstart](https://fal.ai/docs/documentation/agent/sdk/quickstart)
- [SDK overview](https://fal.ai/docs/documentation/agent/sdk)
- [Configuration](https://fal.ai/docs/documentation/agent/sdk/configuration)
- [Responses and recovery](https://fal.ai/docs/documentation/agent/sdk/responses)
- [Questions and approvals](https://fal.ai/docs/documentation/agent/sdk/inputs)
- [Media](https://fal.ai/docs/documentation/agent/sdk/media)
