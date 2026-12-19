"use client";

import { useEffect, useState } from "react";
import type { Priority } from "@/lib/types";
import { decodeClientLinkPayload, type ClientLinkQuestion } from "@/components/client-link";

const PRIORITY_BADGE: Record<Priority, { text: string; classes: string }> = {
  blocking: {
    text: "Blocking",
    classes: "border-rose-200 bg-rose-100/90 text-rose-900",
  },
  important: {
    text: "Important",
    classes: "border-amber-200 bg-amber-100/90 text-amber-900",
  },
  nice: {
    text: "Nice to have",
    classes: "border-stone-200 bg-stone-100 text-stone-700",
  },
};

export default function ClientReplyPage() {
  const [status, setStatus] = useState<"loading" | "ready" | "invalid">("loading");
  const [questions, setQuestions] = useState<ClientLinkQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [copyMessage, setCopyMessage] = useState("");

  useEffect(() => {
    const readHash = () => {
      const decoded = decodeClientLinkPayload(window.location.hash);
      if (!decoded) {
        setQuestions([]);
        setStatus("invalid");
        return;
      }
      setQuestions(decoded.questions);
      setStatus("ready");
    };

    const timer = window.setTimeout(readHash, 0);
    window.addEventListener("hashchange", readHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", readHash);
    };
  }, []);

  const buildReplyText = () => {
    const blocks = questions.map((q, idx) => {
      const answer = (answers[q.id] ?? "").trim();
      return `${idx + 1}. ${q.question}\nAnswer: ${answer || "(No answer provided)"}`;
    });
    return ["Answers to your questions:", "", ...blocks].join("\n\n");
  };

  const handleCopyReply = async () => {
    try {
      await navigator.clipboard.writeText(buildReplyText());
      setCopyMessage("Copied! Paste this reply back to your builder.");
      window.setTimeout(() => setCopyMessage(""), 3000);
    } catch {
      setCopyMessage("Could not copy automatically. Please select and copy your answers manually.");
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6f4ef] text-stone-900">
      <header className="border-b border-stone-200/80 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-stone-950 text-white"
            >
              <svg viewBox="0 0 16 16" fill="none" className="h-4 w-4">
                <path
                  d="M8 2.5 13 5.2 8 7.9 3 5.2 8 2.5Z"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <path
                  d="M3 8l5 2.7L13 8M3 10.8 8 13.5l5-2.7"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="font-serif text-lg font-medium tracking-tight text-stone-950">
              BriefReady
            </span>
          </div>

          <h1 className="mt-4 font-serif text-2xl font-normal tracking-tight text-stone-950 sm:text-3xl">
            Quick questions before work begins
          </h1>
          <p className="mt-2 font-serif text-sm leading-relaxed text-stone-600">
            Answer what you know below, then click <strong>Copy my reply</strong> and send it back.
            Nothing is uploaded or stored on a server.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        {status === "loading" && (
          <div className="rounded-2xl border border-stone-200 bg-white p-6 text-sm text-stone-500">
            Loading questions...
          </div>
        )}

        {status === "invalid" && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900"
          >
            <h2 className="font-serif font-semibold text-rose-950">
              This question link is broken or empty
            </h2>
            <p className="mt-1.5 leading-relaxed">
              The link appears incomplete or damaged. Please ask your builder to create a fresh
              question link and send it again.
            </p>
          </div>
        )}

        {status === "ready" && (
          <div className="space-y-4">
            {questions.map((q, idx) => {
              const badge = PRIORITY_BADGE[q.priority];
              const inputId = `client-answer-${q.id}`;
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs sm:p-5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-stone-400">#{idx + 1}</span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.classes}`}
                    >
                      {badge.text}
                    </span>
                  </div>
                  <label
                    htmlFor={inputId}
                    className="mt-2 block break-words font-serif text-sm font-medium leading-relaxed text-stone-900"
                  >
                    {q.question}
                  </label>
                  <textarea
                    id={inputId}
                    rows={3}
                    value={answers[q.id] ?? ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Type your answer here..."
                    className="mt-2.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 p-3 text-sm leading-6 text-stone-900 placeholder:text-stone-400 focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                  />
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
              <button
                type="button"
                onClick={() => void handleCopyReply()}
                className="min-h-[42px] rounded-xl bg-stone-950 px-5 py-2 text-sm font-medium text-white transition hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
              >
                Copy my reply
              </button>
              {copyMessage && (
                <p role="status" className="text-xs font-medium text-emerald-700">
                  {copyMessage}
                </p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
