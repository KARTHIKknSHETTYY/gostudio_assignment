"use client";

import { Sparkles } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { CreativeRequest, CreativeSnapshot } from "../lib/agent";
import { StarterGallery } from "./starter-gallery";

type Entry = { id: string; prompt: string; response?: CreativeSnapshot; error?: string };
type Update = { response?: CreativeSnapshot; message?: string };

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [reference, setReference] = useState<CreativeSnapshot["media"][number]>();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const composer = useRef<HTMLTextAreaElement>(null);
  const latest = entries.at(-1);
  const awaiting = latest?.response?.pending.length;

  async function send(id: string, request: CreativeRequest) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    const update = (patch: Partial<Entry>) =>
      setEntries((previous) => previous.map((entry) => entry.id === id ? { ...entry, ...patch } : entry));
    update({ error: undefined });
    try {
      const result = await fetch("/api/agent", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request),
      });
      if (!result.ok || !result.body) {
        const error = await result.json().catch(() => null);
        throw new Error(error?.message ?? "Could not connect to fal Agent.");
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
      if (!finalUpdate?.message && (!finalUpdate?.response || finalUpdate.response.phase === "running")) {
        throw new Error("The connection ended early. Resume the existing response if available.");
      }
    } catch (error) {
      update({ error: error instanceof Error ? error.message : "The connection was interrupted." });
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = prompt.trim();
    if (!input || sending.current || awaiting) return;
    const id = crypto.randomUUID();
    setEntries((previous) => [...previous, { id, prompt: input }]);
    setPrompt("");
    setReference(undefined);
    void send(id, { action: "create", commandId: id, prompt: input, artifactId: reference?.id,
      conversationId: entries.findLast((entry) => entry.response)?.response?.conversationId });
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between border-b border-white/10 py-5 font-semibold">
        <span className="flex items-center gap-2"><Sparkles className="size-5 text-violet-400" aria-hidden="true" /> Imagine Studio</span>
        {entries.length > 0 && <button type="button" disabled={busy || Boolean(awaiting)} className="text-sm text-violet-300 disabled:opacity-50"
          onClick={() => { setEntries([]); setPrompt(""); setReference(undefined); }}>New chat</button>}
      </header>
      {entries.length === 0 ? (
        <div className="flex flex-1 items-center py-8">
          <StarterGallery onSelect={(starter) => { setPrompt(starter); composer.current?.focus(); }} />
        </div>
      ) : (
        <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 py-8" aria-label="Image conversation">
          {entries.map(({ id, prompt: input, response, error }) => (
            <article key={id} className="flex flex-col gap-3">
              <p className="max-w-[90%] self-end whitespace-pre-wrap rounded-2xl bg-[#181b22] px-4 py-3">{input}</p>
              {response?.text && <p className="whitespace-pre-wrap leading-relaxed">{response.text}</p>}
              {response?.media.map((item) => (
                <figure key={item.id} className="overflow-hidden rounded-xl border border-white/10 bg-[#181b22]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.url} alt={`Generated image for ${input.slice(0, 100)}`} className="max-h-[65vh] w-full object-contain" />
                  <figcaption className="flex flex-wrap gap-4 p-3 text-sm">
                    <a href={item.url} target="_blank" rel="noreferrer" className="text-violet-300 underline">Open image</a>
                    <button type="button" disabled={busy || Boolean(awaiting)} className="text-violet-300 underline disabled:opacity-50"
                      onClick={() => { setReference(item); composer.current?.focus(); }}>Edit this image</button>
                  </figcaption>
                </figure>
              ))}
              {response?.pending.map((pending) => (
                <form key={pending.id} className="rounded-xl border border-violet-400/30 bg-[#181b22] p-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    const decision = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
                    if (pending.kind === "approval" && decision !== "approve" && decision !== "reject") return;
                    const answer = pending.kind === "approval"
                      ? { kind: "approval" as const, decision: decision === "approve" ? "approve" as const : "reject" as const }
                      : { kind: "answers" as const, answers: pending.questions.map((question) => ({
                        question_id: question.id,
                        selected_option_ids: data.getAll(question.id).map(String),
                        text: String(data.get(`${question.id}-text`) ?? "").trim() || undefined,
                      })) };
                    if (answer.kind === "answers" && answer.answers.some((item) => !item.text && !item.selected_option_ids.length)) return;
                    void send(id, { action: "answer", responseId: response.responseId, inputId: pending.id,
                      commandId: crypto.randomUUID(), answer });
                  }}>
                  <p className="mb-3 whitespace-pre-wrap">{pending.prompt}</p>
                  <fieldset disabled={busy || latest?.id !== id} className="space-y-3">
                    {pending.kind === "approval" ? pending.accepted_answers.map((decision) => (
                      <button key={decision} value={decision} className="mr-2 rounded-lg border border-violet-400 px-3 py-1.5">
                        {decision === "approve" ? "Approve generation" : "Decline"}
                      </button>
                    )) : <>
                      {pending.questions.map((question) => (
                        <fieldset key={question.id} className="space-y-1">
                          <legend>{question.text}</legend>
                          {question.options.map((option) => (
                            <label key={option.id} className="flex gap-2 text-sm">
                              <input name={question.id} value={option.id} type={question.multiple ? "checkbox" : "radio"} />
                              {option.label}
                            </label>
                          ))}
                          {question.allow_text && <input name={`${question.id}-text`} aria-label={question.text} maxLength={2000}
                            placeholder="Type an answer" className="w-full rounded-lg border border-white/20 px-2 py-1" />}
                        </fieldset>
                      ))}
                      <button className="rounded-lg border border-violet-400 px-3 py-1.5">Send answers</button>
                    </>}
                  </fieldset>
                </form>
              ))}
              {error && <p role="alert" className="text-red-300">{error}</p>}
              {response && ["failed", "incomplete", "cancelled"].includes(response.status) && (
                <p role="alert" className="text-amber-300">This fal response ended with status {response.status}.</p>
              )}
              {error && response && response.phase !== "finished" && <button type="button" disabled={busy}
                className="self-start text-violet-300 underline"
                onClick={() => void send(id, { action: "observe", responseId: response.responseId })}>Resume response</button>}
            </article>
          ))}
          {busy && <p role="status" className="text-sm text-violet-300">{latest?.response?.activity ?? "Connecting to fal Agent…"}</p>}
        </section>
      )}
      <form onSubmit={submit} className="sticky bottom-0 mx-auto w-full max-w-3xl bg-[#0b0d10] pt-2 pb-5">
        {reference && <p className="mb-2 text-sm text-violet-200">Editing the selected image <button type="button" onClick={() => setReference(undefined)} className="ml-2 underline">Remove</button></p>}
        <div className="flex items-end gap-3 rounded-2xl border border-white/15 bg-[#181b22] p-3 focus-within:border-violet-500">
          <textarea ref={composer} aria-label="Creative prompt"
            className="min-w-0 flex-1 resize-y px-2 py-1 outline-none"
            placeholder={reference ? "Describe what to change" : "Describe an image, e.g. A blue ceramic mug on a sandstone stand"}
            rows={2} maxLength={4000} value={prompt} disabled={busy || Boolean(awaiting)}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }} />
          <button disabled={busy || Boolean(awaiting) || !prompt.trim()} className="shrink-0 rounded-xl bg-violet-600 px-3 py-2.5 text-sm font-semibold disabled:opacity-40">
            {reference ? "Request edit" : "Create"}
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-gray-400">Image generation uses fal credits.</p>
      </form>
    </main>
  );
}
