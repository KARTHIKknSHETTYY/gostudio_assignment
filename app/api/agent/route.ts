import { Client } from "magic-hour";
import { creativeError, creativeRequest, streamCreativeTurn } from "../../../lib/agent";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const host = request.headers.get("host") ?? "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)
      || request.headers.get("origin") !== `http://${host}`) {
    return Response.json({ message: "Open Imagine Studio on your local machine to generate media." }, { status: 403 });
  }

  const input = creativeRequest.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return Response.json({ message: "Enter a prompt between 1 and 4,000 characters and select a valid output type." }, { status: 400 });
  }
  const token = process.env.MAGIC_HOUR_API_KEY?.trim();
  if (!token) {
    return Response.json({ message: "Set MAGIC_HOUR_API_KEY in .env.local and restart Next.js." }, { status: 503 });
  }
  const client = new Client({ token, timeout: 15_000 });

  const encoder = new TextEncoder();
  const disconnect = new AbortController();
  const signal = AbortSignal.any([request.signal, disconnect.signal, AbortSignal.timeout(10 * 60_000)]);
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        if (!disconnect.signal.aborted && !request.signal.aborted) {
          controller.enqueue(encoder.encode(JSON.stringify(data) + "\n"));
        }
      };
      let projectId: string | undefined;
      try {
        await streamCreativeTurn(input.data, client, signal, (response) => {
          projectId = response.projectId;
          send({ response });
        });
      } catch (error) {
        const recovery = projectId ? ` Check project ${projectId} in Magic Hour before resubmitting.` : "";
        send({ message: creativeError(error) + recovery });
      } finally {
        if (!disconnect.signal.aborted) controller.close();
      }
    },
    cancel() { disconnect.abort(); },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
