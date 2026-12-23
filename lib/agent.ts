import { AgentRequestError, isAgentStopped, type AgentClient, type AgentInputRequest, type AgentResponseView } from "@fal-ai/client";
import { z } from "zod";

const id = z.string().regex(/^[\w-]{1,200}$/);
const commandId = z.uuid();
const answer = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("approval"), decision: z.enum(["approve", "reject"]) }),
  z.object({ kind: z.literal("answers"), answers: z.array(z.object({
    question_id: id, selected_option_ids: z.array(id).max(20), text: z.string().trim().min(1).max(2000).optional(),
  })).min(1).max(20) }),
]);
export const creativeRequest = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), prompt: z.string().trim().min(1).max(4000),
    commandId, conversationId: id.optional(), artifactId: id.optional() })
    .refine((value) => !value.artifactId || value.conversationId),
  z.object({ action: z.literal("answer"), responseId: id, inputId: id, commandId, answer }),
  z.object({ action: z.literal("observe"), responseId: id }),
]);
export type CreativeRequest = z.infer<typeof creativeRequest>;

export type CreativeSnapshot = {
  phase: "running" | "finished" | "waiting";
  status: AgentResponseView["status"];
  text: string;
  activity?: string;
  responseId: string;
  conversationId: string;
  pending: AgentInputRequest[];
  media: Array<{ id: string; url: string }>;
};

export function normalizeResponse(response: AgentResponseView): CreativeSnapshot {
  const media = response.artifacts.flatMap((artifact) => {
    const file = artifact.files?.find(({ mime_type, url }) =>
      mime_type.startsWith("image/") && /^https:\/\//i.test(url),
    );
    return file ? [{ id: artifact.id, url: file.url }] : [];
  });
  return {
    phase: response.fal.phase === "waiting_for_input" ? "waiting" : isAgentStopped(response) ? "finished" : "running",
    status: response.status,
    text: response.output_text,
    activity: response.fal.phase === "queued" ? "Queued at fal…" : "fal Agent is working…",
    responseId: response.id,
    conversationId: response.fal.conversation_id,
    pending: response.pending_inputs.filter(({ status }) => status === "pending"),
    media,
  };
}

export async function streamCreativeTurn(
  request: CreativeRequest,
  client: AgentClient,
  signal: AbortSignal,
  send: (snapshot: CreativeSnapshot) => void,
) {
  const options = { signal, timeoutMs: 30_000 };
  let initial: AgentResponseView;
  if (request.action === "create") {
    initial = await client.responses.create({
      conversation: request.conversationId,
      input: request.artifactId ? [{ role: "user", content: [
        { type: "input_text", text: request.prompt },
        { type: "fal.input_artifact", artifact_id: request.artifactId },
      ] }] : request.prompt,
      fal: { on_ambiguity: "ask", generation_settings_overrides: {
        reviewBeforeGenerating: true,
        ...(request.artifactId ? {} : { preferredModels: { "text-to-image": "fal-ai/flux/schnell" } }),
      } },
    }, { ...options, idempotencyKey: request.commandId });
  } else if (request.action === "answer") {
    initial = await client.responses.answer(request.responseId, {
      input_request_id: request.inputId, answer: request.answer,
    }, { ...options, idempotencyKey: request.commandId });
  } else {
    initial = await client.responses.retrieve(request.responseId, options);
  }
  send(normalizeResponse(initial));
  if (isAgentStopped(initial)) return;
  for await (const snapshot of client.responses.stream(initial.id, { signal, timeoutMs: 270_000 })) {
    if (snapshot.fal.sequence_number > initial.fal.sequence_number) send(normalizeResponse(snapshot));
    if (isAgentStopped(snapshot)) return;
  }
}

export function creativeError(error: unknown) {
  if (error instanceof AgentRequestError) {
    if (error.status === 401) return "fal could not authenticate FAL_KEY (401). Check the assignment key configured on this server.";
    if (error.status === 403) return "fal denied access (403). Check Agent permissions, generation settings access, and account status.";
    if (error.status === 402) return "The fal account has insufficient credits.";
    if (error.status === 429) return "fal is rate limiting requests. Check the existing response before retrying.";
  }
  return "The fal connection was interrupted. Resume the existing response if it was accepted.";
}
