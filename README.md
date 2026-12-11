# Imagine Studio

A creative chat for text-to-image and text-to-video generation using the official Magic Hour Node SDK.

## Prerequisites

- Node.js 22.22 or later and npm
- A Magic Hour account and API key

## Setup

1. Open a terminal in the project directory and install the pinned dependencies with `npm ci`.
2. Create a key in the [Magic Hour Developer Hub](https://magichour.ai/developer?tab=api-keys).
3. Create `.env.local` next to `package.json` and set the required environment variable.

   ```env
   MAGIC_HOUR_API_KEY=your_magic_hour_api_key
   ```

| Environment variable | Required | Purpose |
| --- | --- | --- |
| `MAGIC_HOUR_API_KEY` | Yes | Authenticates server-side Magic Hour requests. |

`.env.local` is ignored by Git. Restart the server after changing the key.

## Run the app

```sh
npm run dev
```

Open http://127.0.0.1:3000 or the local URL printed in the terminal.

Choose **Image** or **Video** in the composer, describe what you want, and select **Create**. You can also pick an example to fill in a short prompt and select the matching format. Image requests generate one 640px Z-Image Turbo still. Video requests generate a three-second 480p LTX 2.5 clip. Sending a request may deduct Magic Hour credits. Check pricing and your plan before testing.

## Request lifecycle

The Next.js route uses Magic Hour's Node SDK to submit one project and poll its status. It streams status updates and the resulting HTTPS media link into the chat. Project links may expire. Magic Hour can continue processing after the browser disconnects, so check the existing project in the Developer Hub before resubmitting. Chat history is held in memory until refresh.

The server keeps the key out of browser code and binds to loopback for local use. Prompts and generated media are processed by Magic Hour. Public hosting needs access controls and spending limits. This integration uses Magic Hour's generation SDK and would need approval as a substitute for the assignment's required fal Agent SDK.

## Checks

```sh
npm test
npm run lint
npm run build
npm run typecheck
```

Tests mock Magic Hour HTTP responses and require neither an API key nor credits.

## Run a production build locally

```sh
npm run build
npm start
```

Open http://127.0.0.1:3000. Stop the development server first if it is using that port.

## Official documentation

- [Magic Hour SDK quickstart](https://docs.magichour.ai/get-started/quick-start)
- [Text-to-image](https://docs.magichour.ai/tools/image/image-generator)
- [Text-to-video](https://docs.magichour.ai/tools/video/text-to-video)
