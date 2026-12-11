import { setTimeout as wait } from "node:timers/promises";
import { ApiError, type Client } from "magic-hour";
import { z } from "zod";

export const creativeRequest = z.object({
  prompt: z.string().trim().min(1).max(4000),
  mode: z.enum(["auto", "image", "video"]).default("auto"),
});
export type CreativeMode = z.infer<typeof creativeRequest>["mode"];
export type CreativeSnapshot = {
  phase: "running" | "finished";
  text: string;
  activity?: string;
  projectId?: string;
  media: Array<{ kind: "image" | "video"; url: string }>;
};

class ProjectError extends Error {}

function downloadUrl(value: string) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password;
}

export async function streamCreativeTurn(
  { prompt, mode }: z.infer<typeof creativeRequest>,
  client: Client,
  signal: AbortSignal,
  send: (snapshot: CreativeSnapshot) => void,
) {
  const video = mode === "video" || (mode === "auto" && /\b(?:video|moving clip)\b/i.test(prompt));
  const kind = video ? "video" : "image";
  const once = { retries: { maxRetries: 0 } };
  signal.throwIfAborted();
  send({ phase: "running", text: "", activity: "Submitting to Magic Hour…", media: [] });
  const { id } = video
    ? await client.v1.textToVideo.create({
      name: "Imagine Studio video", model: "ltx-2.5", endSeconds: 3, aspectRatio: "16:9",
      resolution: "480p", audio: false, style: { prompt },
    }, once)
    : await client.v1.aiImageGenerator.create({
      name: "Imagine Studio image", model: "z-image-turbo", imageCount: 1, aspectRatio: "1:1",
      resolution: "640px", style: { prompt, tool: "ai-photo-generator" },
    }, once);

  let activity = "Project accepted by Magic Hour…";
  const publish = () => send({ phase: "running", text: "", projectId: id, activity, media: [] });
  publish();
  const projects = video ? client.v1.videoProjects : client.v1.imageProjects;
  while (true) {
    signal.throwIfAborted();
    const project = await projects.get({ id });
    signal.throwIfAborted();
    if (project.status === "complete") {
      const file = project.downloads.find(({ url }) => downloadUrl(url));
      if (!file) throw new ProjectError("Magic Hour completed this project without a usable download link.");
      send({
        phase: "finished", text: `Your ${kind} is ready.`, projectId: id,
        media: [{ kind, url: file.url }],
      });
      return;
    }
    if (project.status === "error") throw new ProjectError("Magic Hour could not render this project.");
    if (project.status === "canceled" || project.status === "draft") {
      throw new ProjectError(`Magic Hour reports that this project is ${project.status}.`);
    }
    const status = project.status === "queued" ? "Queued at Magic Hour…" : `Magic Hour is generating your ${kind}…`;
    if (status !== activity) {
      activity = status;
      publish();
    }
    await wait(2500, undefined, { signal });
  }
}

export function creativeError(error: unknown) {
  if (error instanceof ProjectError) return error.message;
  if (error instanceof ApiError) {
    const { status } = error.response;
    if (status === 401) return "Magic Hour rejected the API key. Check MAGIC_HOUR_API_KEY in .env.local.";
    if (status === 402) return "Your Magic Hour account has insufficient credits for this request.";
    if (status === 403) return "Magic Hour denied this request. Check the API key, account plan, and credits.";
    if (status === 429) return "Magic Hour is rate limiting requests. Wait before checking the project.";
    if (status === 400 || status === 422) return "Magic Hour rejected the prompt or generation settings.";
  }
  return "The Magic Hour request could not be completed. Check your Developer Hub for an existing project before trying again.";
}
