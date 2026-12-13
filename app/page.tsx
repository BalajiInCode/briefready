"use client";

import { Fragment, useId, useState, type FormEvent, type ReactNode } from "react";
import type { AnalysisResult, Label, Priority, ReviewItem } from "@/lib/types";
import { sampleRequest, sampleResult } from "@/mock/sample";
import { SAMPLE_REQUESTS } from "@/mock/samples";

const MIN_CHARS = 10;
const MAX_CHARS = 4000;

type TabKey = "review" | "brief" | "questions";

interface EditableQuestion {
  id: string;
  question: string;
  priority: Priority;
  relatesTo?: string;
  included: boolean;
}

const LABEL_BADGE: Record<Label, { text: string; classes: string }> = {
  confirmed: {
    text: "Confirmed",
    classes: "bg-emerald-100 text-emerald-900 border-emerald-300",
  },
  unclear: {
    text: "Unclear",
    classes: "bg-amber-100 text-amber-900 border-amber-300",
  },
  missing: {
    text: "Missing",
    classes: "bg-rose-100 text-rose-900 border-rose-300",
  },
};

const PRIORITY_BADGE: Record<Priority, { text: string; classes: string }> = {
  blocking: {
    text: "Blocking",
    classes: "bg-rose-100 text-rose-900 border-rose-300",
  },
  important: {
    text: "Important",
    classes: "bg-amber-100 text-amber-900 border-amber-300",
  },
  nice: {
    text: "Nice to have",
    classes: "bg-slate-100 text-slate-800 border-slate-300",
  },
};

// Safely escape user-derived terms before building a highlight regex
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Highlight vague words inline using React nodes (no raw HTML injection)
function highlightVagueTerms(text: string, terms: { term: string; reason: string }[]): ReactNode {
  const uniqueTerms = terms
    .map((t) => t.term.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  if (!text || uniqueTerms.length === 0) return text;

  const reasonByTerm = new Map(terms.map((t) => [t.term.trim().toLowerCase(), t.reason]));
  const pattern = new RegExp(`\\b(${uniqueTerms.map(escapeRegex).join("|")})\\b`, "gi");
  const parts = text.split(pattern);

  return parts.map((part, idx) => {
    const reason = reasonByTerm.get(part.toLowerCase());
    if (!reason) return <Fragment key={idx}>{part}</Fragment>;
    return (
      <mark
        key={idx}
        title={reason}
        className="rounded bg-amber-200/80 px-1 py-0.5 font-medium text-amber-950 underline decoration-amber-600 decoration-wavy underline-offset-2"
      >
        {part}
      </mark>
    );
  });
}

function toEditableQuestions(result: AnalysisResult): EditableQuestion[] {
  return result.questions.map((q, index) => ({
    id: `q-${index}`,
    question: q.question,
    priority: q.priority,
    relatesTo: q.relatesTo,
    included: true,
  }));
}

export default function Home() {
  const requestId = useId();
  const helpId = useId();
  const errorId = useId();

  const [requestText, setRequestText] = useState(SAMPLE_REQUESTS[0].text);
  const [analyzedText, setAnalyzedText] = useState("");
  const [selectedSampleId, setSelectedSampleId] = useState(SAMPLE_REQUESTS[0].id);

  const [items, setItems] = useState<ReviewItem[]>([]);
  const [vagueTerms, setVagueTerms] = useState<{ term: string; reason: string }[]>([]);
  const [summary, setSummary] = useState("");
  const [questions, setQuestions] = useState<EditableQuestion[]>([]);
  const [hasResult, setHasResult] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>("review");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [hasSubmitted, setHasSubmitted] = useState(false);

  // Derived lists always stay in sync when items are edited or relabelled
  const confirmedItems = items.filter((item) => item.label === "confirmed");
  const openItems = items.filter((item) => item.label !== "confirmed");
  const unclearCount = items.filter((item) => item.label === "unclear").length;
  const missingCount = items.filter((item) => item.label === "missing").length;

  const trimmedLength = requestText.trim().length;
  const clientValidationError =
    hasSubmitted && trimmedLength < MIN_CHARS
      ? `Please paste at least ${MIN_CHARS} characters before analyzing.`
      : trimmedLength > MAX_CHARS
        ? `Request is too long (max ${MAX_CHARS} characters).`
        : "";

  const applyResult = (sourceText: string, data: AnalysisResult) => {
    setAnalyzedText(sourceText);
    setItems(data.items);
    setVagueTerms(data.vagueTerms);
    setSummary(data.brief.summary);
    setQuestions(toEditableQuestions(data));
    setHasResult(true);
    setActiveTab("review");
  };

  const handleSampleChange = (id: string) => {
    setSelectedSampleId(id);
    const chosen = SAMPLE_REQUESTS.find((s) => s.id === id);
    if (chosen) {
      setRequestText(chosen.text);
      setErrorMessage("");
    }
  };

  const handleLoadDemoOutput = () => {
    setRequestText(sampleRequest);
    setSelectedSampleId(SAMPLE_REQUESTS[0].id);
    setErrorMessage("");
    applyResult(sampleRequest, sampleResult);
  };

  const handleAnalyze = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setHasSubmitted(true);
    setErrorMessage("");

    const trimmed = requestText.trim();
    if (trimmed.length < MIN_CHARS || trimmed.length > MAX_CHARS) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: trimmed }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (AnalysisResult & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok) {
        setErrorMessage(payload?.error ?? "Could not analyze the request. Please try again.");
        return;
      }

      if (!payload || !("items" in payload)) {
        setErrorMessage("Received an unexpected response from the server.");
        return;
      }

      applyResult(trimmed, payload);
    } catch {
      setErrorMessage("Network error. Please check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleItemUpdate = (id: string, patch: Partial<Pick<ReviewItem, "label" | "text">>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleQuestionUpdate = (
    id: string,
    patch: Partial<Pick<EditableQuestion, "question" | "included">>,
  ) => {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const copyText = async (label: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopyStatus(`${label} copied to clipboard.`);
      setTimeout(() => setCopyStatus(""), 2500);
    } catch {
      setCopyStatus("Could not copy automatically. Please select and copy the text.");
    }
  };

  const formatBriefForCopy = () => {
    const confirmedLines = confirmedItems.length
      ? confirmedItems.map((i) => `- ${i.text}`).join("\n")
      : "- None confirmed yet";
    const openLines = openItems.length
      ? openItems.map((i) => `- ${i.text} (To be confirmed)`).join("\n")
      : "- None";

    return [
      "PROJECT BRIEF (DRAFT)",
      "",
      `Summary: ${summary || "Summary not available."}`,
      "",
      "Confirmed:",
      confirmedLines,
      "",
      "To Be Confirmed:",
      openLines,
    ].join("\n");
  };

  const formatChecklistForCopy = () => {
    const lines = [
      ...confirmedItems.map((i) => `[Confirmed] ${i.text}`),
      ...openItems.map((i) => `[To confirm] ${i.text}: to be confirmed`),
    ];
    return ["DELIVERABLES CHECKLIST", "", ...(lines.length ? lines : ["No items yet."])].join("\n");
  };

  const formatQuestionsForCopy = () => {
    const selected = questions.filter((q) => q.included && q.question.trim());
    if (selected.length === 0) return "No questions selected.";
    const lines = selected.map(
      (q, index) => `${index + 1}. [${PRIORITY_BADGE[q.priority].text}] ${q.question.trim()}`,
    );
    return [
      "Hi! Before starting work, could you confirm these quick details?",
      "",
      ...lines,
    ].join("\n");
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">BriefReady</h1>
            <p className="break-words text-sm text-slate-600">
              Turn Messy client requests into quote-verified briefs, checklists, and clear questions.
            </p>
          </div>
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">
            <label htmlFor="sample-select" className="text-xs font-medium text-slate-700">
              Sample request:
            </label>
            <select
              id="sample-select"
              value={selectedSampleId}
              onChange={(e) => handleSampleChange(e.target.value)}
              className="min-h-[40px] w-full min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:w-auto"
            >
              {SAMPLE_REQUESTS.map((sample) => (
                <option key={sample.id} value={sample.id}>
                  {sample.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleLoadDemoOutput}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Preview Mock Sample
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Input form + Vague-word highlighted original text */}
          <section className="flex min-w-0 flex-col gap-5 lg:col-span-5" aria-label="Client request input">
            <form
              onSubmit={handleAnalyze}
              className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-col gap-2">
                <label htmlFor={requestId} className="text-sm font-semibold text-slate-900">
                  Paste client request (WhatsApp, email, or DM)
                </label>
                <p id={helpId} className="text-xs text-slate-600">
                  Enter {MIN_CHARS}–{MAX_CHARS} characters. Nothing is stored; every Confirmed item must
                  match an exact quote from this text.
                </p>
                <textarea
                  id={requestId}
                  name="request"
                  rows={7}
                  value={requestText}
                  onChange={(e) => {
                    setRequestText(e.target.value);
                    if (errorMessage) setErrorMessage("");
                  }}
                  aria-describedby={`${helpId}${clientValidationError ? ` ${errorId}` : ""}`}
                  aria-invalid={Boolean(clientValidationError)}
                  placeholder='Example: "Build a modern website for my candle shop. Need it quickly."'
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                />
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className={trimmedLength > MAX_CHARS ? "font-semibold text-rose-700" : ""}>
                    {requestText.length} / {MAX_CHARS} characters
                  </span>
                  {clientValidationError && (
                    <span id={errorId} className="font-medium text-rose-700">
                      {clientValidationError}
                    </span>
                  )}
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900"
                >
                  {errorMessage}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  {isLoading ? "Analyzing request..." : "Analyze Request"}
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    setRequestText("");
                    setErrorMessage("");
                    setHasSubmitted(false);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  Clear
                </button>
              </div>
            </form>

            {/* Side-by-side original text with vague words highlighted */}
            <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="text-base font-semibold text-slate-950">
                Original Wording &amp; Vague Terms
              </h2>
              {!hasResult ? (
                <p className="mt-2 text-sm text-slate-600">
                  Run <strong>Analyze Request</strong> to see ambiguous words highlighted in place.
                </p>
              ) : (
                <>
                  <div className="mt-3 break-words rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm leading-7 text-slate-900 whitespace-pre-wrap">
                    {highlightVagueTerms(analyzedText, vagueTerms)}
                  </div>
                  <div className="mt-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Flagged Vague Words ({vagueTerms.length})
                    </h3>
                    {vagueTerms.length === 0 ? (
                      <p className="mt-1.5 text-sm text-slate-600">No vague buzzwords flagged.</p>
                    ) : (
                      <ul className="mt-2 space-y-2">
                        {vagueTerms.map((v) => (
                          <li
                            key={v.term}
                            className="break-words rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-sm"
                          >
                            <span className="font-semibold text-amber-950">&ldquo;{v.term}&rdquo;</span>
                            <span className="text-slate-700"> — {v.reason}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Right column: Review items, Editable Brief & Checklist, Prioritised Questions */}
          <section className="flex min-w-0 flex-col gap-4 lg:col-span-7" aria-label="Analysis output">
            <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div
                  role="tablist"
                  aria-label="BriefReady output sections"
                  className="flex w-full min-w-0 gap-2 overflow-x-auto sm:w-auto"
                >
                  {(
                    [
                      { key: "review", label: `Review (${items.length})` },
                      { key: "brief", label: "Brief & Checklist" },
                      { key: "questions", label: `Questions (${questions.length})` },
                    ] as const
                  ).map((tab) => {
                    const selected = activeTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        id={`tab-${tab.key}`}
                        aria-selected={selected}
                        onClick={() => setActiveTab(tab.key)}
                        className={`relative min-h-[40px] shrink-0 whitespace-nowrap px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                          selected
                            ? "border-b-2 border-blue-600 text-blue-700"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {copyStatus && (
                  <p role="status" className="text-xs font-medium text-emerald-700">
                    {copyStatus}
                  </p>
                )}
              </div>

              {!hasResult ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    Paste a client message on the left and click <strong>Analyze Request</strong>.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Or click <strong>Preview Mock Sample</strong> above to inspect the output layout
                    without using API quota.
                  </p>
                </div>
              ) : (
                <div className="mt-4">
                  {/* Tab 1: Review Items */}
                  <div
                    role="tabpanel"
                    aria-labelledby="tab-review"
                    hidden={activeTab !== "review"}
                  >
                    <div className="mb-4 flex flex-wrap gap-2 text-xs font-medium">
                      <span className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-emerald-900">
                        Confirmed: {confirmedItems.length}
                      </span>
                      <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-amber-900">
                        Unclear: {unclearCount}
                      </span>
                      <span className="rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-rose-900">
                        Missing: {missingCount}
                      </span>
                      <span className="w-full text-slate-500 sm:ml-auto sm:w-auto sm:self-center">
                        Edit text or relabel items below — brief updates automatically.
                      </span>
                    </div>

                    <ul className="space-y-3">
                      {items.map((item) => {
                        const badge = LABEL_BADGE[item.label];
                        return (
                          <li
                            key={item.id}
                            className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.classes}`}
                                >
                                  {badge.text}
                                </span>
                                <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                                  {item.category}
                                </span>
                              </div>
                              <label className="flex items-center gap-1.5 text-xs text-slate-600">
                                <span>Relabel:</span>
                                <select
                                  value={item.label}
                                  onChange={(e) =>
                                    handleItemUpdate(item.id, { label: e.target.value as Label })
                                  }
                                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600"
                                >
                                  <option value="confirmed">Confirmed</option>
                                  <option value="unclear">Unclear</option>
                                  <option value="missing">Missing</option>
                                </select>
                              </label>
                            </div>

                            <input
                              type="text"
                              value={item.text}
                              aria-label={`Edit item ${item.id}`}
                              onChange={(e) => handleItemUpdate(item.id, { text: e.target.value })}
                              className="mt-2.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
                            />

                            <p className="mt-2 break-words text-xs text-slate-700">
                              <span className="font-semibold">Quote:</span>{" "}
                              {item.quote ? (
                                <span className="italic">&ldquo;{item.quote}&rdquo;</span>
                              ) : (
                                <span className="text-slate-500">None (missing in request)</span>
                              )}
                            </p>
                            {item.reason && (
                              <p className="mt-1 break-words text-xs text-slate-600">
                                <span className="font-semibold">Why:</span> {item.reason}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Tab 2: Editable Draft Brief & Deliverables Checklist */}
                  <div
                    role="tabpanel"
                    aria-labelledby="tab-brief"
                    hidden={activeTab !== "brief"}
                    className="space-y-5"
                  >
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => copyText("Draft brief", formatBriefForCopy())}
                        className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                      >
                        Copy Brief
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText("Checklist", formatChecklistForCopy())}
                        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                      >
                        Copy Checklist
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="brief-summary"
                        className="block text-sm font-semibold text-slate-900"
                      >
                        Draft Summary (editable)
                      </label>
                      <textarea
                        id="brief-summary"
                        rows={3}
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="min-w-0 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5">
                        <h3 className="text-sm font-semibold text-emerald-950">
                          Confirmed Scope ({confirmedItems.length})
                        </h3>
                        {confirmedItems.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-600">No confirmed items yet.</p>
                        ) : (
                          <ul className="mt-2 list-disc space-y-1 break-words pl-4 text-sm text-slate-800">
                            {confirmedItems.map((i) => (
                              <li key={i.id}>{i.text}</li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="min-w-0 rounded-lg border border-amber-200 bg-amber-50/50 p-3.5">
                        <h3 className="text-sm font-semibold text-amber-950">
                          To Be Confirmed ({openItems.length})
                        </h3>
                        {openItems.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-600">Everything is confirmed.</p>
                        ) : (
                          <ul className="mt-2 list-disc space-y-1 break-words pl-4 text-sm text-slate-800">
                            {openItems.map((i) => (
                              <li key={i.id}>{i.text} (To be confirmed)</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Deliverables Checklist
                      </h3>
                      <ul className="mt-2 space-y-2">
                        {confirmedItems.map((i) => (
                          <li
                            key={`chk-${i.id}`}
                            className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                          >
                            <span className="min-w-0 flex-1 break-words">{i.text}</span>
                            <span className="shrink-0 rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">
                              Confirmed
                            </span>
                          </li>
                        ))}
                        {openItems.map((i) => (
                          <li
                            key={`chk-${i.id}`}
                            className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                          >
                            <span className="min-w-0 flex-1 break-words">{i.text}: to be confirmed</span>
                            <span className="shrink-0 rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                              To confirm
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Tab 3: Prioritised Client Questions */}
                  <div
                    role="tabpanel"
                    aria-labelledby="tab-questions"
                    hidden={activeTab !== "questions"}
                    className="space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-600">
                        Blocking questions appear first. Uncheck or edit any question before copying.
                      </p>
                      <button
                        type="button"
                        onClick={() => copyText("Client questions", formatQuestionsForCopy())}
                        className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                      >
                        Copy Questions for Client
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {questions.map((q) => {
                        const badge = PRIORITY_BADGE[q.priority];
                        return (
                          <div
                            key={q.id}
                            className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                          >
                            <input
                              type="checkbox"
                              id={q.id}
                              checked={q.included}
                              onChange={(e) =>
                                handleQuestionUpdate(q.id, { included: e.target.checked })
                              }
                              className="mt-1 h-4 w-4 accent-blue-600"
                            />
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.classes}`}
                                >
                                  {badge.text}
                                </span>
                                {q.relatesTo && (
                                  <span className="text-xs text-slate-500">
                                    Item {q.relatesTo}
                                  </span>
                                )}
                              </div>
                              <label htmlFor={`${q.id}-text`} className="sr-only">
                                Edit question
                              </label>
                              <input
                                id={`${q.id}-text`}
                                type="text"
                                value={q.question}
                                onChange={(e) =>
                                  handleQuestionUpdate(q.id, { question: e.target.value })
                                }
                                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
