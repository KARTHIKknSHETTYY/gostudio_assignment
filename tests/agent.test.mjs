import assert from "node:assert/strict";
import test from "node:test";
import { creativeRequest, streamCreativeTurn } from "../lib/agent.ts";
import { protect } from "../lib/access.ts";

const signal = new AbortController().signal;
const initial = {
  id: "response-1", status: "queued", output_text: "", pending_inputs: [], artifacts: [],
  fal: { phase: "queued", conversation_id: "conversation-1", sequence_number: 1 },
};
const finished = {
  ...initial, status: "completed", output_text: "Your image is ready.",
  artifacts: [{ id: "image-1", files: [{ url: "https://media.example/image.png", mime_type: "image/png" }] }],
  fal: { ...initial.fal, phase: "finished", sequence_number: 2 },
};

test("generation requests use one fal response and preserve the conversation", async () => {
  const commandId = crypto.randomUUID();
  const request = creativeRequest.parse({ action: "create", prompt: "A mug", commandId, conversationId: "conversation-1" });
  const snapshots = [];
  const client = { responses: {
    async create(payload, options) {
      assert.equal(payload.conversation, "conversation-1");
      assert.equal(payload.fal.generation_settings_overrides.reviewBeforeGenerating, true);
      assert.equal(payload.input, "A mug");
      assert.equal(payload.fal.generation_settings_overrides.preferredModels["text-to-image"], "fal-ai/flux/schnell");
      assert.equal(options.idempotencyKey, commandId);
      return initial;
    },
    async *stream(id) { assert.equal(id, "response-1"); yield initial; yield finished; },
  } };
  await streamCreativeTurn(request, client, signal, (snapshot) => snapshots.push(snapshot));
  assert.equal(snapshots.length, 2);
  assert.equal(snapshots[1].media[0].id, "image-1");
});

test("editing references an artifact from the conversation", async () => {
  const request = creativeRequest.parse({ action: "create", prompt: "Change the background", commandId: crypto.randomUUID(),
    conversationId: "conversation-1", artifactId: "image-1" });
  const client = { responses: { async create(payload) {
    assert.equal(payload.input[0].content[0].text, "Change the background");
    assert.equal(payload.fal.generation_settings_overrides.preferredModels, undefined);
    assert.deepEqual(payload.input[0].content[1], { type: "fal.input_artifact", artifact_id: "image-1" });
    return finished;
  } } };
  await streamCreativeTurn(request, client, signal, () => {});
});

test("approvals and recovery use the existing response instead of creating a new turn", async () => {
  const calls = [];
  const client = { responses: {
    async answer(id, payload) { calls.push([id, payload]); return finished; },
    async retrieve(id) { calls.push(id); return finished; },
  } };
  await streamCreativeTurn(creativeRequest.parse({ action: "answer", responseId: "response-1", inputId: "input-1",
    commandId: crypto.randomUUID(), answer: { kind: "approval", decision: "approve" } }), client, signal, () => {});
  await streamCreativeTurn(creativeRequest.parse({ action: "observe", responseId: "response-1" }), client, signal, () => {});
  assert.deepEqual(calls, [["response-1", { input_request_id: "input-1", answer: { kind: "approval", decision: "approve" } }], "response-1"]);
});

test("reviewer access fails closed and accepts only the configured login", (context) => {
  const previous = [process.env.REVIEWER_LOGIN_ID, process.env.REVIEWER_PASSWORD];
  context.after(() => ["REVIEWER_LOGIN_ID", "REVIEWER_PASSWORD"].forEach((key, index) => {
    if (previous[index] === undefined) delete process.env[key];
    else process.env[key] = previous[index];
  }));
  delete process.env.REVIEWER_LOGIN_ID;
  delete process.env.REVIEWER_PASSWORD;
  const url = "http://localhost:3000/api/agent";
  assert.equal(protect(new Request(url)).status, 503);
  process.env.REVIEWER_LOGIN_ID = "reviewer";
  process.env.REVIEWER_PASSWORD = "test-password";
  assert.equal(protect(new Request(url)).status, 401);
  const credentials = Buffer.from("reviewer:test-password").toString("base64");
  assert.equal(protect(new Request(url, { headers: { Authorization: `Basic ${credentials}` } })), undefined);
});
