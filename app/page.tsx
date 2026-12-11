"use client";

import { ArrowUp, Film, ImageIcon, Sparkles } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { CreativeSnapshot } from "../lib/agent";
import { StarterGallery } from "./starter-gallery";

type Entry = { id: string; prompt: string; response?: CreativeSnapshot; error?: string };
type Update = { response?: CreativeSnapshot; message?: string };

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<"image" | "video">("image");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const composer = useRef<HTMLTextAreaElement>(null);

  function selectStarter(starter: string, output: "image" | "video") {
    setMode(output);
    setPrompt(starter);
    composer.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = prompt.trim();
    if (!input || sending.current) return;
    sending.current = true;
    setBusy(true);
    const id = crypto.randomUUID();
    setEntries((previous) => [...previous, { id, prompt: input }]);
    const update = (patch: Partial<Entry>) => {
      setEntries((previous) => previous.map((entry) => entry.id === id ? { ...entry, ...patch } : entry));
    };

    try {
      const result = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: input, mode }),
      });
      if (!result.ok || !result.body) {
        const error = await result.json().catch(() => null);
        throw new Error(error?.message ?? "Imagine Studio could not reach the agent route.");
      }
      const reader = result.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let finalUpdate: Update | undefined;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          finalUpdate = JSON.parse(line) as Update;
          if (finalUpdate.response) update({ response: finalUpdate.response });
          if (finalUpdate.message) update({ error: finalUpdate.message });
        }
      }
      if (!finalUpdate?.message) {
        const response = finalUpdate?.response;
        if (response?.phase !== "finished") {
          const project = response?.projectId ? `Project ${response.projectId}` : "Your project";
          throw new Error(`The connection ended early. Check whether ${project} is still processing in Magic Hour before trying again.`);
        }
        setPrompt("");
      }
    } catch (error) {
      update({ error: error instanceof Error ? error.message : "The connection was interrupted." });
    } finally {
      setBusy(false);
      sending.current = false;
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <header className="flex items-center gap-2 border-b border-white/10 py-5 font-semibold">
        <Sparkles className="size-5 text-violet-400" /> Imagine Studio
      </header>
      {entries.length === 0 ? (
        <div className="flex flex-1 items-center py-8">
          <StarterGallery onSelect={selectStarter} />
        </div>
      ) : (
      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 py-8" aria-label="Agent conversation">
        {entries.map(({ id, prompt: input, response, error }) => (
          <article key={id} className="flex flex-col gap-3">
            <p className="max-w-[90%] self-end whitespace-pre-wrap rounded-2xl bg-[#181b22] px-4 py-3">{input}</p>
            {response?.text && <p className="whitespace-pre-wrap leading-relaxed">{response.text}</p>}
            {response?.media.map((item) => (
              <figure key={item.url} className="overflow-hidden rounded-xl border border-white/10 bg-[#181b22]">
                {item.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.url} alt={`Agent result for ${input.slice(0, 100)}`} className="max-h-[70vh] w-full object-contain" />
                ) : <video src={item.url} controls preload="metadata" className="max-h-[70vh] w-full" />}
                <figcaption className="p-3"><a href={item.url} target="_blank" rel="noreferrer" className="text-sm text-violet-300 underline">Open original</a></figcaption>
              </figure>
            ))}
            {error && <p role="alert" className="text-red-300">{error}</p>}
          </article>
        ))}
        {busy && <p role="status" className="text-sm text-violet-300">{entries.at(-1)?.response?.activity ?? "Connecting to Magic Hour…"}</p>}
      </section>
      )}
      <form onSubmit={submit} className="sticky bottom-0 mx-auto w-full max-w-3xl bg-[#0b0d10] pt-2 pb-5">
        <fieldset disabled={busy} className="mb-2 flex gap-2">
          <legend className="sr-only">What do you want to create?</legend>
          {([
            { value: "image", label: "Image", Icon: ImageIcon },
            { value: "video", label: "Video", Icon: Film },
          ] as const).map(({ value, label, Icon }) => (
            <label key={value} className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-[#181b22] px-3 py-1.5 text-sm text-gray-300 has-checked:border-violet-500 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-violet-400 has-disabled:cursor-default">
              <input type="radio" name="output" value={value} checked={mode === value} onChange={() => setMode(value)} className="sr-only" />
              <Icon size={16} aria-hidden="true" /> {label}
            </label>
          ))}
        </fieldset>
        <div className="flex items-end gap-3 rounded-2xl border border-white/15 bg-[#181b22] p-3 focus-within:border-violet-500">
          <textarea ref={composer} className="min-w-0 flex-1 resize-y px-2 py-1 outline-none" aria-label="Creative prompt"
            placeholder={mode === "image" ? "Describe your image, e.g. A fox in a snowy forest" : "Describe your video, e.g. Waves rolling onto a beach"}
            rows={2} maxLength={4000} value={prompt} disabled={busy}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }} />
          <button aria-label={`Create ${mode}`} disabled={busy || !prompt.trim()} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2.5 text-sm font-semibold hover:bg-violet-500 disabled:opacity-40">Create<ArrowUp size={18} aria-hidden="true" className="hidden sm:block" /></button>
        </div>
        <p className="mt-2 text-center text-xs text-gray-400">Sending uses Magic Hour credits. Video can take several minutes.</p>
      </form>
    </main>
  );
}
