import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { Client } from "magic-hour";
import { creativeError, creativeRequest, streamCreativeTurn } from "../lib/agent.ts";

async function mockApi(context, respond) {
  const requests = [];
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    requests.push({ method: request.method, path: request.url, auth: request.headers.authorization,
      body: body ? JSON.parse(body) : undefined });
    const [status, payload] = respond(request);
    response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(payload));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  context.after(() => new Promise((resolve) => server.close(resolve)));
  return { client: new Client({ token: "test-key", baseUrl: `http://127.0.0.1:${server.address().port}` }), requests };
}

test("rejects empty prompts and invalid output modes", () => {
  assert.equal(creativeRequest.safeParse({ prompt: " " }).success, false);
  assert.equal(creativeRequest.safeParse({ prompt: "A forest", mode: "edit" }).success, false);
});

for (const kind of ["image", "video"]) {
  test(`generates a Magic Hour ${kind} through the real SDK with mocked HTTP`, async (context) => {
    const video = kind === "video";
    const url = video ? "https://example.com/result.mp4" : "https://example.com/result.png";
    const { client, requests } = await mockApi(context, (request) => request.method === "POST"
      ? [200, { id: "project-1", credits_charged: 5, frame_cost: 5, estimated_frame_cost: 72 }]
      : [200, {
        id: "project-1", name: "Example", status: "complete", created_at: "2026-01-01T00:00:00Z",
        credits_charged: 5, total_frame_cost: 5, downloads: [{ url, expires_at: "2026-01-02T00:00:00Z" }],
        error: null, enabled: true, type: video ? "TEXT_TO_VIDEO" : "AI_IMAGE",
        ...(video ? { download: null, fps: 24, width: 848, height: 480, start_seconds: 0, end_seconds: 3 } : { image_count: 1 }),
      }]);
    const updates = [];
    await streamCreativeTurn(creativeRequest.parse({ prompt: "A forest", mode: kind }),
      client, new AbortController().signal, (snapshot) => updates.push(snapshot));
    assert.deepEqual(requests.map(({ method, path }) => [method, path]), [
      ["POST", video ? "/v1/text-to-video" : "/v1/ai-image-generator"],
      ["GET", `/v1/${kind}-projects/project-1`],
    ]);
    assert.ok(requests.every(({ auth }) => auth === "Bearer test-key"));
    assert.equal(requests[0].body.style.prompt, "A forest");
    assert.equal(requests[0].body.model, video ? "ltx-2.5" : "z-image-turbo");
    assert.equal(requests[0].body[video ? "end_seconds" : "image_count"], video ? 3 : 1);
    assert.deepEqual(updates.at(-1).media, [{ kind, url }]);
    assert.equal(updates.at(-1).projectId, "project-1");
  });
}

test("surfaces credit errors without retrying the submission", async (context) => {
  const { client, requests } = await mockApi(context, () => [402, { message: "Insufficient credits" }]);
  await assert.rejects(
    streamCreativeTurn(creativeRequest.parse({ prompt: "A forest" }), client, new AbortController().signal, () => {}),
    (error) => /insufficient credits/.test(creativeError(error)),
  );
  assert.equal(requests.length, 1);
});
