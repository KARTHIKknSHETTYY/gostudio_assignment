import { createFalClient } from "@fal-ai/client";
import { protect } from "../../../lib/access";
import { creativeError, creativeRequest, streamCreativeTurn } from "../../../lib/agent";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = protect(request);
  if (denied) return denied;
  const origin = request.headers.get("origin") ?? "";
  if (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")
      || request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ message: "Open Imagine Studio to submit a request." }, { status: 403 });
  }

  const input = creativeRequest.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return Response.json({ message: "Check the prompt or pending response and try again." }, { status: 400 });
  }
  const token = process.env.FAL_KEY?.trim();
  if (!token) {
    return Response.json({ message: "The server needs FAL_KEY to connect to fal Agent." }, { status: 503 });
  }
  const client = createFalClient({ credentials: token, retry: { maxRetries: 0 } }).agent;

  const encoder = new TextEncoder();
  const disconnect = new AbortController();
  const signal = AbortSignal.any([request.signal, disconnect.signal, AbortSignal.timeout(285_000)]);
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        if (!disconnect.signal.aborted && !request.signal.aborted) {
          controller.enqueue(encoder.encode(JSON.stringify(data) + "\n"));
        }
      };
      try {
        await streamCreativeTurn(input.data, client, signal, (response) => {
          send({ response });
        });
      } catch (error) {
        send({ message: creativeError(error) });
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
