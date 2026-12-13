"use client";

import { Fragment, useId, useState, type FormEvent, type ReactNode } from "react";
import type { AnalysisResult, Label, Priority, ReviewItem } from "@/lib/types";
import { sampleRequest, sampleResult } from "@/mock/sample";
import { SAMPLE_REQUESTS } from "@/mock/samples";

const MIN_CHARS = 10;
const MAX_CHARS = 4000;

type TabKey = "review" | "brief" | "checklist" | "questions";

interface EditableQuestion {
  id: string;
  question: string;
  priority: Priority;
  relatesTo?: string;
  included: boolean;
}

const LABEL_STYLES: Record<
  Label,
  {
    heading: string;
    dot: string;
    card: string;
    pill: string;
    label: string;
  }
> = {
  confirmed: {
    heading: "CONFIRMED",
    dot: "bg-emerald-600",
    card: "border-emerald-200/90 bg-emerald-50/70",
    pill: "border-emerald-200 bg-emerald-100/90 text-emerald-900",
    label: "Confirmed",
  },
  unclear: {
    heading: "UNCLEAR",
    dot: "bg-amber-500",
    card: "border-amber-200/90 bg-amber-50/70",
    pill: "border-amber-200 bg-amber-100/90 text-amber-900",
    label: "Unclear",
  },
  missing: {
    heading: "MISSING",
    dot: "bg-rose-500",
    card: "border-rose-200/90 bg-rose-50/70",
    pill: "border-rose-200 bg-rose-100/90 text-rose-900",
    label: "Missing",
  },
};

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
        className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-stone-900"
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

function TabIcon({ tab }: { tab: TabKey }) {
  if (tab === "review") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 shrink-0">
        <rect x="2.5" y="2" width="11" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
        <path d="M5 5.5h6M5 8h6M5 10.5h4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  if (tab === "brief") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 shrink-0">
        <path
          d="M4 2.5h5.5L12.5 5.5v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1Z"
          stroke="currentColor"
          strokeWidth="1.3"
        />
        <path d="M9.5 2.5v3h3" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    );
  }
  if (tab === "checklist") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 shrink-0">
        <path
          d="M3 4.5h1.5M7 4.5h6M3 8h1.5M7 8h6M3 11.5h1.5M7 11.5h6"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 shrink-0">
      <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M6.6 6.4a1.5 1.5 0 0 1 2.8.6c0 .9-1.4 1.2-1.4 2.1M8 11.3v.2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Home() {
  const requestId = useId();
  const helpId = useId();
  const errorId = useId();

  const [requestText, setRequestText] = useState("");
  const [analyzedText, setAnalyzedText] = useState("");
  const [selectedSampleId, setSelectedSampleId] = useState("");
  const [isMockPreview, setIsMockPreview] = useState(false);

  const [items, setItems] = useState<ReviewItem[]>([]);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [vagueTerms, setVagueTerms] = useState<{ term: string; reason: string }[]>([]);
  const [summary, setSummary] = useState("");
  const [questions, setQuestions] = useState<EditableQuestion[]>([]);
  const [hasResult, setHasResult] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>("review");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [hasSubmitted, setHasSubmitted] = useState(false);

  // Derived lists always stay in sync when items are edited, deleted, or relabelled
  const confirmedItems = items.filter((item) => item.label === "confirmed");
  const unclearItems = items.filter((item) => item.label === "unclear");
  const missingItems = items.filter((item) => item.label === "missing");
  const openItems = items.filter((item) => item.label !== "confirmed");

  const trimmedLength = requestText.trim().length;
  const clientValidationError =
    hasSubmitted && trimmedLength < MIN_CHARS
      ? `Please paste at least ${MIN_CHARS} characters before analyzing.`
      : trimmedLength > MAX_CHARS
        ? `Request is too long (max ${MAX_CHARS} characters).`
        : "";

  const applyResult = (sourceText: string, data: AnalysisResult, mockFlag = false) => {
    setAnalyzedText(sourceText);
    setItems(data.items);
    setEditingItemId(null);
    setVagueTerms(data.vagueTerms);
    setSummary(data.brief.summary);
    setQuestions(toEditableQuestions(data));
    setIsMockPreview(mockFlag);
    setHasResult(true);
    setActiveTab("review");
  };

  const handleSampleChange = (id: string) => {
    setSelectedSampleId(id);
    const chosen = SAMPLE_REQUESTS.find((s) => s.id === id);
    if (chosen) {
      setRequestText(chosen.text);
      setErrorMessage("");
      setHasSubmitted(false);
    }
  };

  const handleLoadDemoOutput = () => {
    setRequestText(sampleRequest);
    setSelectedSampleId("");
    setErrorMessage("");
    setHasSubmitted(false);
    applyResult(sampleRequest, sampleResult, true);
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

      applyResult(trimmed, payload, false);
    } catch {
      setErrorMessage("Network error. Please check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleItemUpdate = (id: string, patch: Partial<Pick<ReviewItem, "label" | "text">>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleItemDelete = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (editingItemId === id) setEditingItemId(null);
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

  const reviewGroups: { label: Label; items: ReviewItem[] }[] = [
    { label: "confirmed", items: confirmedItems },
    { label: "unclear", items: unclearItems },
    { label: "missing", items: missingItems },
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6f4ef] text-stone-900">
      <header className="border-b border-stone-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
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

          <h1 className="mt-4 max-w-2xl font-serif text-3xl leading-[1.15] font-normal tracking-tight text-stone-950 sm:text-[40px]">
            Turn a vague client request into a brief you can actually build from.
          </h1>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-xl text-sm leading-relaxed text-stone-500">
              Paste the request. You get what is confirmed, what is unclear, what is missing — plus
              a draft brief, a checklist and the questions to send back.
            </p>
            <span className="shrink-0 text-[11px] font-medium tracking-[0.14em] uppercase text-stone-400">
              TERRABIOME · BRIEFREADY
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left column: Client request input card */}
          <section className="min-w-0 lg:col-span-5" aria-label="Client request input">
            <form
              onSubmit={handleAnalyze}
              className="min-w-0 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs sm:p-5"
            >
              <div className="flex flex-col gap-2">
                <label
                  htmlFor={requestId}
                  className="text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-500"
                >
                  Client request
                </label>
                <textarea
                  id={requestId}
                  name="request"
                  rows={9}
                  value={requestText}
                  onChange={(e) => {
                    setRequestText(e.target.value);
                    if (errorMessage) setErrorMessage("");
                  }}
                  aria-describedby={`${helpId}${clientValidationError ? ` ${errorId}` : ""}`}
                  aria-invalid={Boolean(clientValidationError)}
                  placeholder="Paste the message your client sent you..."
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white p-3.5 text-sm leading-6 text-stone-900 placeholder:text-stone-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
                  <span id={helpId}>
                    {clientValidationError ? (
                      <span id={errorId} className="font-medium text-rose-700">
                        {clientValidationError}
                      </span>
                    ) : (
                      `Up to ${MAX_CHARS.toLocaleString()} characters.`
                    )}
                  </span>
                  <span className={trimmedLength > MAX_CHARS ? "font-semibold text-rose-700" : ""}>
                    {requestText.length} / {MAX_CHARS.toLocaleString()}
                  </span>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900"
                >
                  {errorMessage}
                </div>
              )}

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <label htmlFor="sample-select" className="sr-only">
                  Try a sample request
                </label>
                <select
                  id="sample-select"
                  value={selectedSampleId}
                  onChange={(e) => handleSampleChange(e.target.value)}
                  className="min-h-[42px] w-full min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                >
                  <option value="">Try a sample...</option>
                  {SAMPLE_REQUESTS.map((sample) => (
                    <option key={sample.id} value={sample.id}>
                      {sample.title}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={isLoading}
                  className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-5 py-2 text-sm font-medium text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 disabled:cursor-not-allowed disabled:opacity-60 ${
                    trimmedLength > 0
                      ? "bg-stone-950 hover:bg-stone-800"
                      : "bg-stone-400 hover:bg-stone-600"
                  }`}
                >
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
                    <path
                      d="M8 2 9.4 6.6 14 8l-4.6 1.4L8 14l-1.4-4.6L2 8l4.6-1.4L8 2Z"
                      fill="currentColor"
                    />
                  </svg>
                  {isLoading ? "Analyzing..." : "Analyze"}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs text-stone-500">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleLoadDemoOutput}
                  className="font-medium text-stone-600 underline decoration-stone-300 underline-offset-2 hover:text-stone-950 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-stone-900"
                >
                  Preview mock sample
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    setRequestText("");
                    setSelectedSampleId("");
                    setErrorMessage("");
                    setHasSubmitted(false);
                  }}
                  className="font-medium text-stone-500 hover:text-stone-900 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-stone-900"
                >
                  Clear
                </button>
              </div>
            </form>
          </section>

          {/* Right column: Empty state OR Original Request + 4-tab analysis */}
          <section className="flex min-w-0 flex-col gap-5 lg:col-span-7" aria-label="Analysis output">
            {!hasResult ? (
              <div className="min-w-0 rounded-2xl border border-dashed border-stone-300 bg-white/75 p-6 sm:p-8">
                <h2 className="text-base font-semibold text-stone-900">Nothing analyzed yet</h2>
                <p className="mt-1 text-sm text-stone-500">
                  Add a request on the left and you will see a review of it here.
                </p>

                <ol className="mt-6 space-y-4">
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-xs font-medium text-stone-600">
                      1
                    </span>
                    <p className="text-sm leading-relaxed text-stone-600">
                      Paste the client message, or load a sample from the dropdown.
                    </p>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-xs font-medium text-stone-600">
                      2
                    </span>
                    <p className="text-sm leading-relaxed text-stone-600">
                      Press <strong className="font-semibold text-stone-800">Analyze</strong>. The
                      request is read for what it states, what it leaves open and what it never
                      mentions.
                    </p>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-xs font-medium text-stone-600">
                      3
                    </span>
                    <p className="text-sm leading-relaxed text-stone-600">
                      Work through the four tabs — edit anything, then copy the brief, checklist and
                      questions back to your client.
                    </p>
                  </li>
                </ol>

                <div className="mt-6 flex flex-wrap gap-2" aria-hidden="true">
                  {(["review", "brief", "checklist", "questions"] as const).map((tab) => (
                    <span
                      key={tab}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium capitalize text-stone-500"
                    >
                      <TabIcon tab={tab} />
                      {tab}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {/* Top-right card: Original request with vague words highlighted */}
                <div className="min-w-0 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-500">
                      Original request
                    </h2>
                    {isMockPreview && (
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase text-stone-500">
                        Mock data
                      </span>
                    )}
                  </div>

                  <p className="mt-3 break-words text-sm leading-7 text-stone-800 whitespace-pre-wrap">
                    {highlightVagueTerms(analyzedText, vagueTerms)}
                  </p>

                  <div className="mt-3 flex items-center gap-2 text-xs text-stone-500">
                    <span
                      aria-hidden="true"
                      className="inline-block h-2.5 w-3.5 shrink-0 rounded-xs bg-amber-100 ring-1 ring-amber-200"
                    />
                    <span>Highlighted words are vague and need a definition.</span>
                  </div>

                  {vagueTerms.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {vagueTerms.map((v) => (
                        <li
                          key={v.term}
                          className="break-words rounded-lg border border-amber-200/80 bg-amber-50/70 px-2.5 py-1 text-xs text-stone-700"
                        >
                          <span className="font-semibold text-stone-900">&ldquo;{v.term}&rdquo;</span>
                          {v.reason ? ` — ${v.reason}` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Bottom-right card: 4-tab output */}
                <div className="min-w-0 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs sm:p-5">
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3.5">
                    <div
                      role="tablist"
                      aria-label="BriefReady output sections"
                      className="flex w-full min-w-0 items-center gap-1.5 overflow-x-auto sm:w-auto"
                    >
                      {(
                        [
                          { key: "review", label: "Review", count: items.length },
                          { key: "brief", label: "Brief" },
                          { key: "checklist", label: "Checklist" },
                          { key: "questions", label: "Questions", count: questions.length },
                        ] as { key: TabKey; label: string; count?: number }[]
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
                            className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 ${
                              selected
                                ? "bg-stone-950 text-white"
                                : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                            }`}
                          >
                            <TabIcon tab={tab.key} />
                            <span>{tab.label}</span>
                            {typeof tab.count === "number" && (
                              <span
                                className={`text-xs ${
                                  selected ? "text-stone-300" : "text-stone-400"
                                }`}
                              >
                                {tab.count}
                              </span>
                            )}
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

                  <div className="mt-4">
                    {/* Tab 1: Review */}
                    <div
                      role="tabpanel"
                      aria-labelledby="tab-review"
                      hidden={activeTab !== "review"}
                      className="space-y-5"
                    >
                      {items.length === 0 ? (
                        <p className="py-4 text-sm text-stone-500">No review items remaining.</p>
                      ) : (
                        reviewGroups.map((group) => {
                          if (group.items.length === 0) return null;
                          const style = LABEL_STYLES[group.label];
                          return (
                            <div key={group.label} className="space-y-2.5">
                              <div className="flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className={`h-2 w-2 rounded-full ${style.dot}`}
                                />
                                <h3 className="text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-700">
                                  {style.heading}
                                </h3>
                                <span className="text-xs font-medium text-stone-400">
                                  {group.items.length}
                                </span>
                              </div>

                              <ul className="space-y-2.5">
                                {group.items.map((item) => {
                                  const isEditing = editingItemId === item.id;
                                  return (
                                    <li
                                      key={item.id}
                                      className={`rounded-xl border p-4 ${style.card}`}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                          {isEditing ? (
                                            <input
                                              type="text"
                                              value={item.text}
                                              aria-label={`Edit item ${item.id}`}
                                              onChange={(e) =>
                                                handleItemUpdate(item.id, { text: e.target.value })
                                              }
                                              onKeyDown={(e) => {
                                                if (e.key === "Enter") setEditingItemId(null);
                                              }}
                                              autoFocus
                                              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-medium text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-900"
                                            />
                                          ) : (
                                            <p className="break-words text-sm font-semibold text-stone-900">
                                              {item.text}
                                            </p>
                                          )}
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1">
                                          <button
                                            type="button"
                                            aria-label={isEditing ? "Finish editing item" : "Edit item"}
                                            onClick={() =>
                                              setEditingItemId(isEditing ? null : item.id)
                                            }
                                            className="rounded-md p-1.5 text-stone-500 transition hover:bg-white/70 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-900"
                                          >
                                            <svg
                                              aria-hidden="true"
                                              viewBox="0 0 16 16"
                                              fill="none"
                                              className="h-3.5 w-3.5"
                                            >
                                              <path
                                                d="M11.3 2.7a1.4 1.4 0 0 1 2 2L5.5 12.5 3 13l.5-2.5 7.8-7.8Z"
                                                stroke="currentColor"
                                                strokeWidth="1.3"
                                                strokeLinejoin="round"
                                              />
                                            </svg>
                                          </button>
                                          <button
                                            type="button"
                                            aria-label="Delete item"
                                            onClick={() => handleItemDelete(item.id)}
                                            className="rounded-md p-1.5 text-stone-500 transition hover:bg-white/70 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-stone-900"
                                          >
                                            <svg
                                              aria-hidden="true"
                                              viewBox="0 0 16 16"
                                              fill="none"
                                              className="h-3.5 w-3.5"
                                            >
                                              <path
                                                d="M3 4.5h10M6 4.5V3h4v1.5M5 4.5v8.2a.8.8 0 0 0 .8.8h4.4a.8.8 0 0 0 .8-.8V4.5"
                                                stroke="currentColor"
                                                strokeWidth="1.3"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                              />
                                            </svg>
                                          </button>
                                        </div>
                                      </div>

                                      {item.quote ? (
                                        <p className="mt-1 break-words text-xs italic text-stone-500">
                                          &ldquo;{item.quote}&rdquo;
                                        </p>
                                      ) : (
                                        <p className="mt-1 text-xs italic text-stone-500">
                                          Not mentioned in the request
                                        </p>
                                      )}

                                      {item.reason && (
                                        <p className="mt-1 break-words text-xs text-stone-600">
                                          {item.reason}
                                        </p>
                                      )}

                                      <div className="mt-3 flex flex-wrap items-center gap-2">
                                        <label className="sr-only" htmlFor={`relabel-${item.id}`}>
                                          Relabel item
                                        </label>
                                        <select
                                          id={`relabel-${item.id}`}
                                          value={item.label}
                                          onChange={(e) =>
                                            handleItemUpdate(item.id, {
                                              label: e.target.value as Label,
                                            })
                                          }
                                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-stone-900 ${style.pill}`}
                                        >
                                          <option value="confirmed">Confirmed</option>
                                          <option value="unclear">Unclear</option>
                                          <option value="missing">Missing</option>
                                        </select>
                                        <span className="rounded-full border border-stone-200/80 bg-white/70 px-2.5 py-0.5 text-[11px] font-medium text-stone-600">
                                          {item.category}
                                        </span>
                                      </div>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Tab 2: Brief */}
                    <div
                      role="tabpanel"
                      aria-labelledby="tab-brief"
                      hidden={activeTab !== "brief"}
                      className="space-y-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-stone-500">
                          Built from confirmed details only; unresolved items stay &ldquo;To be
                          confirmed.&rdquo;
                        </p>
                        <button
                          type="button"
                          onClick={() => copyText("Draft brief", formatBriefForCopy())}
                          className="min-h-[38px] rounded-xl bg-stone-950 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                        >
                          Copy Brief
                        </button>
                      </div>

                      <div>
                        <label
                          htmlFor="brief-summary"
                          className="block text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-500"
                        >
                          Draft summary (editable)
                        </label>
                        <textarea
                          id="brief-summary"
                          rows={3}
                          value={summary}
                          onChange={(e) => setSummary(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white p-3 text-sm leading-6 text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-900"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="min-w-0 rounded-xl border border-emerald-200/90 bg-emerald-50/70 p-4">
                          <h3 className="text-[11px] font-semibold tracking-[0.12em] uppercase text-emerald-900">
                            Confirmed scope ({confirmedItems.length})
                          </h3>
                          {confirmedItems.length === 0 ? (
                            <p className="mt-2 text-xs text-stone-600">No confirmed items yet.</p>
                          ) : (
                            <ul className="mt-2 list-disc space-y-1 break-words pl-4 text-sm text-stone-800">
                              {confirmedItems.map((i) => (
                                <li key={i.id}>{i.text}</li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div className="min-w-0 rounded-xl border border-amber-200/90 bg-amber-50/70 p-4">
                          <h3 className="text-[11px] font-semibold tracking-[0.12em] uppercase text-amber-900">
                            To be confirmed ({openItems.length})
                          </h3>
                          {openItems.length === 0 ? (
                            <p className="mt-2 text-xs text-stone-600">Everything is confirmed.</p>
                          ) : (
                            <ul className="mt-2 list-disc space-y-1 break-words pl-4 text-sm text-stone-800">
                              {openItems.map((i) => (
                                <li key={i.id}>{i.text} (To be confirmed)</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Tab 3: Checklist */}
                    <div
                      role="tabpanel"
                      aria-labelledby="tab-checklist"
                      hidden={activeTab !== "checklist"}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-500">
                          Deliverables checklist
                        </h3>
                        <button
                          type="button"
                          onClick={() => copyText("Checklist", formatChecklistForCopy())}
                          className="min-h-[38px] rounded-xl bg-stone-950 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                        >
                          Copy Checklist
                        </button>
                      </div>

                      <ul className="space-y-2">
                        {confirmedItems.map((i) => (
                          <li
                            key={`chk-${i.id}`}
                            className="flex items-start justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-sm"
                          >
                            <span className="min-w-0 flex-1 break-words text-stone-800">
                              {i.text}
                            </span>
                            <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-100/90 px-2.5 py-0.5 text-xs font-medium text-emerald-900">
                              Confirmed
                            </span>
                          </li>
                        ))}
                        {openItems.map((i) => (
                          <li
                            key={`chk-${i.id}`}
                            className="flex items-start justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-sm"
                          >
                            <span className="min-w-0 flex-1 break-words text-stone-800">
                              {i.text}: to be confirmed
                            </span>
                            <span className="shrink-0 rounded-full border border-amber-200 bg-amber-100/90 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                              To confirm
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Tab 4: Questions */}
                    <div
                      role="tabpanel"
                      aria-labelledby="tab-questions"
                      hidden={activeTab !== "questions"}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-stone-500">
                          Blocking questions appear first. Uncheck or edit any question before
                          copying.
                        </p>
                        <button
                          type="button"
                          onClick={() => copyText("Client questions", formatQuestionsForCopy())}
                          className="min-h-[38px] rounded-xl bg-stone-950 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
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
                              className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-3.5"
                            >
                              <input
                                type="checkbox"
                                id={q.id}
                                checked={q.included}
                                onChange={(e) =>
                                  handleQuestionUpdate(q.id, { included: e.target.checked })
                                }
                                className="mt-1 h-4 w-4 accent-stone-900"
                              />
                              <div className="min-w-0 flex-1 space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.classes}`}
                                  >
                                    {badge.text}
                                  </span>
                                  {q.relatesTo && (
                                    <span className="text-xs text-stone-400">
                                      Item {q.relatesTo}
                                    </span>
                                  )}
                                </div>
                                <label htmlFor={`${q.id}-text`} className="sr-only">
                                  Edit question
                                </label>
                                <textarea
                                  id={`${q.id}-text`}
                                  rows={2}
                                  value={q.question}
                                  onChange={(e) =>
                                    handleQuestionUpdate(q.id, { question: e.target.value })
                                  }
                                  className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-900"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
