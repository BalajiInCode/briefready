"use client";

import { Fragment, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import type {
  AnalysisResult,
  ChangeEntry,
  Label,
  Priority,
  ReviewItem,
  RiskFinding,
  RiskResult,
  Severity,
  UpdateResult,
} from "@/lib/types";
import { sampleRequest, sampleResult } from "@/mock/sample";
import { SAMPLE_REQUESTS } from "@/mock/samples";
import FoldSend from "@/components/react-bits/FoldSend";
import LatticeLoader from "@/components/react-bits/LatticeLoader";
import GooeyNav from "@/components/react-bits/GooeyNav";
import SpringCheck from "@/components/react-bits/SpringCheck";
import { encodeClientLinkPayload } from "@/components/client-link";

const MIN_CHARS = 10;
const MIN_REPLY_CHARS = 5;
const MAX_CHARS = 4000;
const LONG_LINK_WARN_CHARS = 6000;
const REQUEST_TIMEOUT_MS = 30_000;
const SESSION_STORAGE_KEY = "briefready:session:v1";

type TabKey = "review" | "brief" | "checklist" | "questions" | "risks";
const TAB_KEYS: TabKey[] = ["review", "brief", "checklist", "questions", "risks"];

interface StoredSession {
  requestText: string;
  analyzedText: string;
  selectedSampleId: string;
  isMockPreview: boolean;
  items: ReviewItem[];
  vagueTerms: { term: string; reason: string }[];
  summary: string;
  questions: EditableQuestion[];
  hasResult: boolean;
  activeTab: TabKey;
  checkedChecklist: Record<string, boolean>;
  elapsedSeconds?: number;
  replyText: string;
  changes: ChangeEntry[] | null;
  riskFindings?: RiskFinding[];
}

function hasRealWords(text: string): boolean {
  return /\p{L}{2,}/u.test(text);
}

function hasReplyLetters(text: string): boolean {
  return /\p{L}/u.test(text);
}

const CHANGE_LABEL_TEXT: Record<ChangeEntry["from"], string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
  new: "New",
};

function toFriendlyErrorMessage(status: number, serverError?: unknown): string {
  if (status === 429) {
    return "You have made too many requests in a short time. Please wait a minute and try again.";
  }
  if (status === 504) {
    return "The AI service took too long to respond. Please try again.";
  }
  if (status >= 500) {
    return "Our server had trouble analyzing this request. Please try again in a moment.";
  }
  if (typeof serverError === "string") {
    const clean = serverError.trim();
    if (clean.length > 0 && clean.length <= 200 && !/[<>]|stack|exception|at\s+\w+\s*\(/i.test(clean)) {
      return clean;
    }
  }
  return "Please check your request text and try again.";
}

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

const SEVERITY_BADGE: Record<Severity, { text: string; classes: string }> = {
  high: {
    text: "High severity",
    classes: "border-rose-200 bg-rose-100/90 text-rose-900",
  },
  medium: {
    text: "Medium severity",
    classes: "border-amber-200 bg-amber-100/90 text-amber-900",
  },
  low: {
    text: "Low severity",
    classes: "border-stone-300 bg-stone-100 text-stone-800",
  },
};

const KIND_LABEL: Record<RiskFinding["kind"], string> = {
  conflict: "Conflict",
  implied: "Implied need",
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
  if (tab === "risks") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 shrink-0">
        <path
          d="M8 2.3 14 13H2L8 2.3Z"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path d="M8 6.4v3.1M8 11.4v.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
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
  const [loadStatus, setLoadStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState<number | undefined>(undefined);
  const [checkedChecklist, setCheckedChecklist] = useState<Record<string, boolean>>({});
  const [errorMessage, setErrorMessage] = useState("");
  const [canRetry, setCanRetry] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [foldKey, setFoldKey] = useState(0);

  const [replyText, setReplyText] = useState("");
  const [replySubmitted, setReplySubmitted] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState("");
  const [updateCanRetry, setUpdateCanRetry] = useState(false);
  const [changes, setChanges] = useState<ChangeEntry[] | null>(null);
  const [clientLink, setClientLink] = useState("");
  const [clientLinkNotice, setClientLinkNotice] = useState("");
  const [riskFindings, setRiskFindings] = useState<RiskFinding[]>([]);
  const [isRisksLoading, setIsRisksLoading] = useState(false);
  const [risksError, setRisksError] = useState("");

  const isSubmittingRef = useRef(false);
  const isUpdatingRef = useRef(false);
  const isHydratedRef = useRef(false);
  const isPopStateRef = useRef(false);
  const risksAbortRef = useRef<AbortController | null>(null);
  const risksRequestSeqRef = useRef(0);

  const isAnyBusy = isLoading || isUpdating;

  // Derived lists always stay in sync when items are edited, deleted, or relabelled
  const confirmedItems = items.filter((item) => item.label === "confirmed");
  const unclearItems = items.filter((item) => item.label === "unclear");
  const missingItems = items.filter((item) => item.label === "missing");
  const openItems = items.filter((item) => item.label !== "confirmed");
  const changeByItemId = new Map((changes ?? []).map((c) => [c.itemId, c]));

  const trimmedText = requestText.trim();
  const trimmedLength = trimmedText.length;
  const isOverLimit = requestText.length > MAX_CHARS || trimmedLength > MAX_CHARS;
  const clientValidationError = isOverLimit
    ? `Request is too long (max ${MAX_CHARS.toLocaleString()} characters).`
    : hasSubmitted && trimmedLength === 0
      ? "Please paste a project request before analyzing."
      : hasSubmitted && trimmedLength < MIN_CHARS
        ? `Please paste a longer request (at least ${MIN_CHARS} characters).`
        : hasSubmitted && !hasRealWords(trimmedText)
          ? "Please include real words describing your project (not just symbols, numbers, or emoji)."
          : "";

  const trimmedReply = replyText.trim();
  const isReplyOverLimit = replyText.length > MAX_CHARS || trimmedReply.length > MAX_CHARS;
  const replyValidationError = isReplyOverLimit
    ? `Client reply is too long (max ${MAX_CHARS.toLocaleString()} characters).`
    : replySubmitted && trimmedReply.length === 0
      ? "Please paste the client's reply before updating."
      : replySubmitted && trimmedReply.length < MIN_REPLY_CHARS
        ? `Please paste a longer reply (at least ${MIN_REPLY_CHARS} characters).`
        : replySubmitted && !hasReplyLetters(trimmedReply)
          ? "Client reply must include real words (not just symbols, numbers, or emoji)."
          : "";

  const pushNavHistory = (nextHasResult: boolean, nextTab: TabKey) => {
    if (typeof window === "undefined" || isPopStateRef.current) return;
    window.history.pushState({ briefready: true, hasResult: nextHasResult, activeTab: nextTab }, "");
  };

  // Restore saved session from sessionStorage and wire browser back/forward navigation
  useEffect(() => {
    const restoreTimer = window.setTimeout(() => {
      try {
        const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<StoredSession> | null;
          if (parsed && typeof parsed === "object") {
            if (typeof parsed.requestText === "string") setRequestText(parsed.requestText);
            if (typeof parsed.analyzedText === "string") setAnalyzedText(parsed.analyzedText);
            if (typeof parsed.selectedSampleId === "string") setSelectedSampleId(parsed.selectedSampleId);
            if (typeof parsed.isMockPreview === "boolean") setIsMockPreview(parsed.isMockPreview);
            if (Array.isArray(parsed.items)) setItems(parsed.items);
            if (Array.isArray(parsed.vagueTerms)) setVagueTerms(parsed.vagueTerms);
            if (typeof parsed.summary === "string") setSummary(parsed.summary);
            if (Array.isArray(parsed.questions)) setQuestions(parsed.questions);
            if (typeof parsed.hasResult === "boolean") setHasResult(parsed.hasResult);
            if (parsed.activeTab && TAB_KEYS.includes(parsed.activeTab)) setActiveTab(parsed.activeTab);
            if (parsed.checkedChecklist && typeof parsed.checkedChecklist === "object") {
              setCheckedChecklist(parsed.checkedChecklist);
            }
            if (typeof parsed.elapsedSeconds === "number") {
              setElapsedSeconds(parsed.elapsedSeconds);
              if (parsed.hasResult) setLoadStatus("done");
            }
            if (typeof parsed.replyText === "string") setReplyText(parsed.replyText);
            if (Array.isArray(parsed.changes)) setChanges(parsed.changes);
            if (Array.isArray(parsed.riskFindings)) setRiskFindings(parsed.riskFindings);
          }
        }
      } catch {
        // Ignore corrupted sessionStorage entries
      } finally {
        isHydratedRef.current = true;
      }
    }, 0);

    const onPopState = (event: PopStateEvent) => {
      isPopStateRef.current = true;
      const state = event.state as { briefready?: boolean; hasResult?: boolean; activeTab?: TabKey } | null;
      if (state?.briefready) {
        setHasResult(Boolean(state.hasResult));
        if (state.activeTab && TAB_KEYS.includes(state.activeTab)) {
          setActiveTab(state.activeTab);
        }
      } else {
        setHasResult(false);
        setActiveTab("review");
      }
      window.setTimeout(() => {
        isPopStateRef.current = false;
      }, 0);
    };

    window.addEventListener("popstate", onPopState);
    return () => {
      window.clearTimeout(restoreTimer);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  // Persist current session to sessionStorage so page refresh keeps user work
  useEffect(() => {
    if (!isHydratedRef.current) return;
    try {
      const payload: StoredSession = {
        requestText,
        analyzedText,
        selectedSampleId,
        isMockPreview,
        items,
        vagueTerms,
        summary,
        questions,
        hasResult,
        activeTab,
        checkedChecklist,
        elapsedSeconds,
        replyText,
        changes,
        riskFindings,
      };
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / private mode restrictions
    }
  }, [
    requestText,
    analyzedText,
    selectedSampleId,
    isMockPreview,
    items,
    vagueTerms,
    summary,
    questions,
    hasResult,
    activeTab,
    checkedChecklist,
    elapsedSeconds,
    replyText,
    changes,
    riskFindings,
  ]);

  const applyResult = (sourceText: string, data: AnalysisResult, mockFlag = false, clearChanges = true) => {
    setAnalyzedText(sourceText);
    setItems(data.items);
    setEditingItemId(null);
    setCheckedChecklist({});
    setVagueTerms(data.vagueTerms);
    setSummary(data.brief.summary);
    setQuestions(toEditableQuestions(data));
    setIsMockPreview(mockFlag);
    setHasResult(true);
    setActiveTab("review");
    setClientLink("");
    setClientLinkNotice("");
    if (clearChanges) setChanges(null);
    pushNavHistory(true, "review");
  };

  const handleTabChange = (nextTab: TabKey) => {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    if (hasResult) pushNavHistory(true, nextTab);
  };

  const handleSampleChange = (id: string) => {
    setSelectedSampleId(id);
    const chosen = SAMPLE_REQUESTS.find((s) => s.id === id);
    if (chosen) {
      setRequestText(chosen.text);
      setErrorMessage("");
      setCanRetry(false);
      setLoadStatus("idle");
      setElapsedSeconds(undefined);
      setHasSubmitted(false);
    }
  };

  const handleLoadDemoOutput = () => {
    risksAbortRef.current?.abort();
    risksRequestSeqRef.current += 1;
    setRequestText(sampleRequest);
    setSelectedSampleId("");
    setErrorMessage("");
    setCanRetry(false);
    setLoadStatus("idle");
    setElapsedSeconds(undefined);
    setHasSubmitted(false);
    setReplyText("");
    setUpdateError("");
    setRiskFindings([]);
    setIsRisksLoading(false);
    setRisksError("");
    applyResult(sampleRequest, sampleResult, true);
  };

  const handleClearAll = () => {
    if (isAnyBusy) return;
    risksAbortRef.current?.abort();
    risksRequestSeqRef.current += 1;
    setRequestText("");
    setAnalyzedText("");
    setSelectedSampleId("");
    setIsMockPreview(false);
    setItems([]);
    setEditingItemId(null);
    setCheckedChecklist({});
    setVagueTerms([]);
    setSummary("");
    setQuestions([]);
    setHasResult(false);
    setActiveTab("review");
    setErrorMessage("");
    setCanRetry(false);
    setCopyStatus("");
    setLoadStatus("idle");
    setElapsedSeconds(undefined);
    setHasSubmitted(false);
    setReplyText("");
    setReplySubmitted(false);
    setUpdateError("");
    setUpdateCanRetry(false);
    setChanges(null);
    setClientLink("");
    setClientLinkNotice("");
    setRiskFindings([]);
    setIsRisksLoading(false);
    setRisksError("");
    setFoldKey((k) => k + 1);
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  };

  // Non-blocking background scan for contradictions and implied needs
  const fetchRisks = async (sourceRequest: string, reviewItems: ReviewItem[]) => {
    const cleanRequest = sourceRequest.trim();
    if (cleanRequest.length < MIN_CHARS) return;

    risksAbortRef.current?.abort();
    const controller = new AbortController();
    risksAbortRef.current = controller;
    const seq = ++risksRequestSeqRef.current;

    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    setIsRisksLoading(true);
    setRisksError("");

    try {
      const response = await fetch("/api/risks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request: cleanRequest,
          items: reviewItems,
        }),
        signal: controller.signal,
      });

      if (seq !== risksRequestSeqRef.current) return;

      const payload = (await response.json().catch(() => null)) as
        | (RiskResult & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok) {
        setRiskFindings([]);
        setRisksError(
          response.status === 404
            ? "Risk scan is unavailable right now. Please try again later."
            : toFriendlyErrorMessage(response.status, payload?.error),
        );
        return;
      }

      if (!payload || !("findings" in payload) || !Array.isArray(payload.findings)) {
        setRiskFindings([]);
        setRisksError("Received an unexpected risks response. Please try again.");
        return;
      }

      setRiskFindings(payload.findings);
    } catch (err) {
      if (seq !== risksRequestSeqRef.current) return;
      if (err instanceof DOMException && err.name === "AbortError" && !timedOut) {
        return;
      }
      setRiskFindings([]);
      setRisksError(
        timedOut
          ? "The risk check timed out after 30 seconds. Please try again."
          : "Network error while checking risks. Please try again.",
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (seq === risksRequestSeqRef.current) {
        setIsRisksLoading(false);
      }
    }
  };

  const runAnalyze = async () => {
    if (isSubmittingRef.current || isUpdatingRef.current) return;
    setHasSubmitted(true);
    setErrorMessage("");
    setCanRetry(false);

    const trimmed = requestText.trim();
    if (
      trimmed.length < MIN_CHARS ||
      requestText.length > MAX_CHARS ||
      trimmed.length > MAX_CHARS ||
      !hasRealWords(trimmed)
    ) {
      throw new Error("Validation failed.");
    }

    isSubmittingRef.current = true;
    setIsLoading(true);
    setLoadStatus("working");
    setElapsedSeconds(undefined);
    const startedAt = performance.now();
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let handledError = false;

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: trimmed }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as
        | (AnalysisResult & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok) {
        const msg = toFriendlyErrorMessage(response.status, payload?.error);
        handledError = true;
        setElapsedSeconds((performance.now() - startedAt) / 1000);
        setErrorMessage(msg);
        setCanRetry(response.status !== 400);
        setLoadStatus("error");
        throw new Error(msg);
      }

      if (!payload || !("items" in payload)) {
        const msg = "Received an unexpected response from the server. Please try again.";
        handledError = true;
        setElapsedSeconds((performance.now() - startedAt) / 1000);
        setErrorMessage(msg);
        setCanRetry(true);
        setLoadStatus("error");
        throw new Error(msg);
      }

      setElapsedSeconds((performance.now() - startedAt) / 1000);
      applyResult(trimmed, payload, false, true);
      setLoadStatus("done");
      setRiskFindings([]);
      setRisksError("");
      void fetchRisks(trimmed, payload.items);
    } catch (err) {
      if (!handledError) {
        setElapsedSeconds((performance.now() - startedAt) / 1000);
        const isTimeout = err instanceof DOMException && err.name === "AbortError";
        const msg = isTimeout
          ? "The request timed out after 30 seconds. Please try again."
          : "Network error. Please check your connection and try again.";
        setErrorMessage(msg);
        setCanRetry(true);
        setLoadStatus("error");
      }
      throw err;
    } finally {
      window.clearTimeout(timeoutId);
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
  };

  const runUpdate = async () => {
    if (isUpdatingRef.current || isSubmittingRef.current || !hasResult) return;
    setReplySubmitted(true);
    setUpdateError("");
    setUpdateCanRetry(false);

    const trimmed = replyText.trim();
    const baseRequest = (analyzedText || requestText).trim();
    if (
      baseRequest.length < MIN_CHARS ||
      trimmed.length < MIN_REPLY_CHARS ||
      replyText.length > MAX_CHARS ||
      trimmed.length > MAX_CHARS ||
      !hasReplyLetters(trimmed)
    ) {
      return;
    }

    isUpdatingRef.current = true;
    setIsUpdating(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch("/api/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request: baseRequest,
          items,
          reply: trimmed,
        }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as
        | (UpdateResult & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok) {
        setUpdateError(toFriendlyErrorMessage(response.status, payload?.error));
        setUpdateCanRetry(response.status !== 400);
        return;
      }

      if (!payload || !("result" in payload) || !("changes" in payload)) {
        setUpdateError("Received an unexpected response from the server. Please try again.");
        setUpdateCanRetry(true);
        return;
      }

      applyResult(baseRequest, payload.result, false, false);
      setChanges(payload.changes);
      setReplySubmitted(false);
      void fetchRisks(baseRequest, payload.result.items);
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === "AbortError";
      setUpdateError(
        isTimeout
          ? "The update timed out after 30 seconds. Please try again."
          : "Network error. Please check your connection and try again.",
      );
      setUpdateCanRetry(true);
    } finally {
      window.clearTimeout(timeoutId);
      isUpdatingRef.current = false;
      setIsUpdating(false);
    }
  };

  const triggerAnalyze = () => {
    if (isAnyBusy) return;
    void runAnalyze()
      .then(() => setFoldKey((k) => k + 1))
      .catch(() => {
        // Errors are surfaced via clientValidationError / errorMessage
      });
  };

  const handleAnalyze = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    triggerAnalyze();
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

  const buildMarkdownExport = () => {
    const confirmedLines = confirmedItems.length
      ? confirmedItems.map((i) => `- ${i.text}`)
      : ["- None confirmed yet"];
    const openLines = openItems.length
      ? openItems.map((i) => `- ${i.text} (To be confirmed)`)
      : ["- None"];
    const checklistLines = [
      ...confirmedItems.map((i) => `- [x] ${i.text}`),
      ...openItems.map((i) => `- [ ] ${i.text}: to be confirmed`),
    ];
    const selectedQuestions = questions.filter((q) => q.included && q.question.trim());
    const questionLines = selectedQuestions.length
      ? selectedQuestions.map(
          (q, idx) => `${idx + 1}. **[${PRIORITY_BADGE[q.priority].text}]** ${q.question.trim()}`,
        )
      : ["No open questions selected."];

    return [
      "# Project Brief",
      "",
      "## Summary",
      summary || "Summary not available.",
      "",
      "## Confirmed Scope",
      ...confirmedLines,
      "",
      "## To Be Confirmed",
      ...openLines,
      "",
      "## Deliverables Checklist",
      ...(checklistLines.length ? checklistLines : ["- No items yet."]),
      "",
      "## Client Questions",
      ...questionLines,
      "",
    ].join("\n");
  };

  const handleDownloadMarkdown = () => {
    const md = buildMarkdownExport();
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "briefready-brief.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCreateClientLink = () => {
    if (isAnyBusy) return;
    const selected = questions
      .filter((q) => q.included && q.question.trim())
      .map((q) => ({ id: q.id, question: q.question.trim(), priority: q.priority }));
    if (selected.length === 0) {
      setClientLink("");
      setClientLinkNotice("Select at least one question in the Questions tab to create a link.");
      return;
    }
    const encoded = encodeClientLinkPayload({ v: 1, questions: selected });
    const url = `${window.location.origin}/client#${encoded}`;
    setClientLink(url);
    setClientLinkNotice("");
  };

  const reviewGroups: { label: Label; items: ReviewItem[] }[] = [
    { label: "confirmed", items: confirmedItems },
    { label: "unclear", items: unclearItems },
    { label: "missing", items: missingItems },
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6f4ef] text-stone-900 print:bg-white">
      <header className="border-b border-stone-200/80 bg-white print:hidden">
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
            <p className="max-w-xl font-serif text-sm leading-relaxed text-stone-600">
              Paste the request. You get what is confirmed, what is unclear, what is missing — plus
              a draft brief, a checklist and the questions to send back.
            </p>
            <span className="shrink-0 font-serif text-[11px] font-medium tracking-[0.14em] uppercase text-stone-500">
              TERRABIOME · BRIEFREADY
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 print:hidden">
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
                  className="font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-600"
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
                    if (errorMessage) {
                      setErrorMessage("");
                      setCanRetry(false);
                    }
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                      e.preventDefault();
                      triggerAnalyze();
                    }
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
                      `Up to ${MAX_CHARS.toLocaleString()} characters · Ctrl+Enter to analyze`
                    )}
                  </span>
                  <span className={isOverLimit ? "font-semibold text-rose-700" : ""}>
                    {requestText.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
                  </span>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900"
                >
                  <span className="min-w-0 flex-1 break-words">{errorMessage}</span>
                  {canRetry && (
                    <button
                      type="button"
                      disabled={isAnyBusy}
                      onClick={triggerAnalyze}
                      className="shrink-0 rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-900 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                    >
                      Try again
                    </button>
                  )}
                </div>
              )}

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <label htmlFor="sample-select" className="sr-only">
                  Try a sample request
                </label>
                <select
                  id="sample-select"
                  disabled={isAnyBusy}
                  value={selectedSampleId}
                  onChange={(e) => handleSampleChange(e.target.value)}
                  className="min-h-[42px] w-full min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                >
                  <option value="">Try a sample...</option>
                  {SAMPLE_REQUESTS.map((sample) => (
                    <option key={sample.id} value={sample.id}>
                      {sample.title}
                    </option>
                  ))}
                </select>
                <FoldSend
                  key={foldKey}
                  onSend={runAnalyze}
                  label="Analyze"
                  pendingLabel="Analyzing"
                  successLabel="Analyzed"
                  retryLabel="Try again"
                  background={trimmedLength > 0 && !isOverLimit ? "#0c0a09" : "#a8a29e"}
                  color="#fafaf9"
                  successColor="#8cd8b6"
                  errorColor="#f29b91"
                  width={154}
                  height={42}
                  radius={12}
                  foldDuration={420}
                  flightDuration={520}
                  resetDelay={1400}
                  disabled={isAnyBusy}
                  className="shrink-0 self-end sm:self-auto"
                />
              </div>

              {isLoading && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mt-3 flex items-center gap-2 text-xs font-medium text-stone-600"
                >
                  <span
                    aria-hidden="true"
                    className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-stone-300 border-t-stone-900"
                  />
                  <span>Analyzing your request (up to 30s)...</span>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs text-stone-500">
                <button
                  type="button"
                  disabled={isAnyBusy}
                  onClick={handleLoadDemoOutput}
                  className="font-medium text-stone-600 underline decoration-stone-300 underline-offset-2 hover:text-stone-950 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-stone-900"
                >
                  Preview mock sample
                </button>
                <button
                  type="button"
                  disabled={isAnyBusy}
                  onClick={handleClearAll}
                  className="font-medium text-stone-500 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-stone-900"
                >
                  Clear
                </button>
              </div>
            </form>

            {hasResult && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runUpdate();
                }}
                className="mt-5 min-w-0 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs sm:p-5"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="client-reply-input"
                      className="font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-600"
                    >
                      Client reply
                    </label>
                    <span className="text-[11px] text-stone-400">Update from follow-up</span>
                  </div>
                  <textarea
                    id="client-reply-input"
                    name="reply"
                    rows={5}
                    value={replyText}
                    onChange={(e) => {
                      setReplyText(e.target.value);
                      if (updateError) {
                        setUpdateError("");
                        setUpdateCanRetry(false);
                      }
                    }}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        void runUpdate();
                      }
                    }}
                    aria-invalid={Boolean(replyValidationError)}
                    placeholder="Paste what your client replied (e.g. deadline, budget, extra features)..."
                    className="mt-1 w-full rounded-xl border border-stone-200 bg-white p-3.5 text-sm leading-6 text-stone-900 placeholder:text-stone-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
                    <span>
                      {replyValidationError ? (
                        <span className="font-medium text-rose-700">{replyValidationError}</span>
                      ) : (
                        `Up to ${MAX_CHARS.toLocaleString()} characters · Ctrl+Enter to update`
                      )}
                    </span>
                    <span className={isReplyOverLimit ? "font-semibold text-rose-700" : ""}>
                      {replyText.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
                    </span>
                  </div>
                </div>

                {updateError && (
                  <div
                    role="alert"
                    className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900"
                  >
                    <span className="min-w-0 flex-1 break-words">{updateError}</span>
                    {updateCanRetry && (
                      <button
                        type="button"
                        disabled={isAnyBusy}
                        onClick={() => void runUpdate()}
                        className="shrink-0 rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-900 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                      >
                        Try again
                      </button>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="submit"
                    disabled={isAnyBusy}
                    className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-stone-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                  >
                    {isUpdating && (
                      <span
                        aria-hidden="true"
                        className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-stone-400 border-t-white"
                      />
                    )}
                    {isUpdating ? "Updating..." : "Update brief"}
                  </button>
                  {replyText && (
                    <button
                      type="button"
                      disabled={isAnyBusy}
                      onClick={() => {
                        setReplyText("");
                        setReplySubmitted(false);
                        setUpdateError("");
                        setUpdateCanRetry(false);
                      }}
                      className="text-xs font-medium text-stone-500 hover:text-stone-900 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-stone-900"
                    >
                      Clear reply
                    </button>
                  )}
                </div>
              </form>
            )}
          </section>

          {/* Right column: Empty state / LatticeLoader / Original Request + tabs */}
          <section className="flex min-w-0 flex-col gap-5 lg:col-span-7" aria-label="Analysis output">
            {loadStatus !== "idle" && (hasResult || loadStatus !== "working") && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-200/90 bg-white px-4 py-2.5 shadow-xs">
                <LatticeLoader
                  status={loadStatus}
                  elapsed={loadStatus === "working" ? undefined : elapsedSeconds}
                  label="Analyzing brief"
                  doneLabel="Analyzed in"
                  errorLabel="Failed after"
                  pattern="orbit"
                  grid={3}
                  shape="round"
                  color="#1c1917"
                  doneColor="#059669"
                  errorColor="#dc2626"
                  cellSize={6}
                  gap={2}
                  fontSize={13}
                  step={90}
                  idleOpacity={0.15}
                  showTimer
                />
              </div>
            )}

            {!hasResult && loadStatus === "working" ? (
              <div className="min-w-0 rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs sm:p-8">
                <LatticeLoader
                  status="working"
                  label="Analyzing brief"
                  doneLabel="Analyzed in"
                  errorLabel="Failed after"
                  pattern="orbit"
                  grid={3}
                  shape="round"
                  color="#1c1917"
                  doneColor="#059669"
                  errorColor="#dc2626"
                  cellSize={7}
                  gap={3}
                  fontSize={15}
                  step={90}
                  idleOpacity={0.15}
                  showTimer
                />
                <p className="mt-3 text-sm leading-relaxed text-stone-500">
                  Verifying quotes word-for-word, catching vague terms, and building your brief,
                  checklist, and client questions...
                </p>
              </div>
            ) : !hasResult ? (
              <div className="min-w-0 rounded-2xl border border-dashed border-stone-300 bg-white/75 p-6 sm:p-8">
                <h2 className="font-serif text-base font-semibold text-stone-900">
                  Nothing analyzed yet
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Add a request on the left and you will see a review of it here.
                </p>

                <ol className="mt-6 space-y-4">
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white font-serif text-xs font-medium text-stone-600">
                      1
                    </span>
                    <p className="font-serif text-sm font-medium leading-relaxed text-stone-700">
                      Paste the client message, or load a sample from the dropdown.
                    </p>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white font-serif text-xs font-medium text-stone-600">
                      2
                    </span>
                    <p className="font-serif text-sm font-medium leading-relaxed text-stone-700">
                      Press <strong className="font-semibold text-stone-900">Analyze</strong>. The
                      request is read for what it states, what it leaves open and what it never
                      mentions.
                    </p>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white font-serif text-xs font-medium text-stone-600">
                      3
                    </span>
                    <p className="font-serif text-sm font-medium leading-relaxed text-stone-700">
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
                {trimmedText !== analyzedText.trim() && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/90 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950">
                    <span>
                      Request edited since last analysis. Re-analyze to update this brief.
                    </span>
                    <button
                      type="button"
                      disabled={isAnyBusy}
                      onClick={triggerAnalyze}
                      className="shrink-0 rounded-lg bg-stone-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                    >
                      Re-analyze
                    </button>
                  </div>
                )}

                {changes !== null && (
                  <div className="min-w-0 rounded-2xl border border-sky-200/90 bg-sky-50/70 p-4 shadow-xs sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-sky-900">
                        What changed ({changes.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => setChanges(null)}
                        className="text-xs font-medium text-sky-800 hover:text-sky-950 focus-visible:outline-2 focus-visible:outline-stone-900"
                      >
                        Dismiss
                      </button>
                    </div>
                    {changes.length === 0 ? (
                      <p className="mt-2 text-sm text-sky-900">
                        No items changed from this reply — the existing review items stay as-is.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2.5">
                        {changes.map((c, idx) => (
                          <li
                            key={`${c.itemId}-${idx}`}
                            className="rounded-xl border border-sky-200/80 bg-white/90 p-3 text-sm"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="min-w-0 flex-1 break-words font-semibold text-stone-900">
                                {c.text}
                              </span>
                              <span className="shrink-0 rounded-full border border-sky-200 bg-sky-100 px-2.5 py-0.5 text-xs font-medium text-sky-900">
                                {CHANGE_LABEL_TEXT[c.from]} &rarr; {CHANGE_LABEL_TEXT[c.to]}
                              </span>
                            </div>
                            {c.replyQuote && (
                              <p className="mt-1 break-words text-xs italic text-stone-600">
                                &ldquo;{c.replyQuote}&rdquo;
                              </p>
                            )}
                            {c.note && (
                              <p className="mt-1 break-words text-xs text-stone-500">{c.note}</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* Top-right card: Original request with vague words highlighted */}
                <div className="min-w-0 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-600">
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

                {/* Export & client link actions */}
                <div className="min-w-0 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <span className="font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-600">
                      Export &amp; share
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadMarkdown}
                        className="min-h-[36px] rounded-xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-800 transition hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                      >
                        Download Markdown
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="min-h-[36px] rounded-xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-800 transition hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                      >
                        Print / Save as PDF
                      </button>
                      <button
                        type="button"
                        disabled={isAnyBusy}
                        onClick={handleCreateClientLink}
                        className="min-h-[36px] rounded-xl bg-stone-950 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                      >
                        Create client link
                      </button>
                    </div>
                  </div>

                  {clientLinkNotice && (
                    <p className="mt-2.5 text-xs font-medium text-amber-800">{clientLinkNotice}</p>
                  )}

                  {clientLink && (
                    <div className="mt-3 space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="generated-client-link" className="sr-only">
                          Shareable client question link
                        </label>
                        <input
                          id="generated-client-link"
                          type="text"
                          readOnly
                          value={clientLink}
                          onFocus={(e) => e.currentTarget.select()}
                          className="min-w-0 flex-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 font-mono text-xs text-stone-800 focus-visible:outline-2 focus-visible:outline-stone-900"
                        />
                        <button
                          type="button"
                          onClick={() => void copyText("Client link", clientLink)}
                          className="min-h-[34px] shrink-0 rounded-lg bg-stone-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                        >
                          Copy link
                        </button>
                      </div>
                      {clientLink.length > LONG_LINK_WARN_CHARS && (
                        <p className="text-xs font-medium text-amber-800">
                          Warning: This link is {clientLink.length.toLocaleString()} characters long
                          (over {LONG_LINK_WARN_CHARS.toLocaleString()}). Some chat apps may trim long
                          URLs — consider unchecking a few questions first.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom-right card: 4-tab output */}
                <div className="min-w-0 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs sm:p-5">
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3.5">
                    <GooeyNav
                      ariaLabel="BriefReady output sections"
                      items={[
                        { id: "tab-review", label: `Review (${items.length})`, icon: <TabIcon tab="review" /> },
                        { id: "tab-brief", label: "Brief", icon: <TabIcon tab="brief" /> },
                        { id: "tab-checklist", label: "Checklist", icon: <TabIcon tab="checklist" /> },
                        {
                          id: "tab-questions",
                          label: `Questions (${questions.length})`,
                          icon: <TabIcon tab="questions" />,
                        },
                        {
                          id: "tab-risks",
                          label: "Risks",
                          badge: isRisksLoading ? "…" : riskFindings.length,
                          icon: <TabIcon tab="risks" />,
                        },
                      ]}
                      activeIndex={TAB_KEYS.indexOf(activeTab)}
                      onChange={(index) => handleTabChange(TAB_KEYS[index])}
                      theme="light"
                      color="#0c0a09"
                      activeTextColor="#ffffff"
                      size="sm"
                      frame={true}
                      particleCount={14}
                      spread={52}
                      animationTime={550}
                      timeVariance={260}
                      gooeyness={0.5}
                      wobble={0.45}
                      hoverEffect={true}
                    />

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
                                <h3 className="font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-700">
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
                                        {changeByItemId.has(item.id) && (
                                          <span className="rounded-full border border-sky-200 bg-sky-100 px-2.5 py-0.5 text-[11px] font-medium text-sky-900">
                                            {changeByItemId.get(item.id)!.from === "new"
                                              ? "New from reply"
                                              : `Updated: ${CHANGE_LABEL_TEXT[changeByItemId.get(item.id)!.from]} → ${CHANGE_LABEL_TEXT[changeByItemId.get(item.id)!.to]}`}
                                          </span>
                                        )}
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
                          className="block font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-600"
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
                          <h3 className="font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-emerald-900">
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
                          <h3 className="font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-amber-900">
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
                        <h3 className="font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-600">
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
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-1.5 text-sm sm:flex-nowrap sm:gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <SpringCheck
                                label={i.text}
                                checked={Boolean(checkedChecklist[i.id])}
                                onChange={(checked) =>
                                  setCheckedChecklist((prev) => ({ ...prev, [i.id]: checked }))
                                }
                                color="#1c1917"
                                fillColor="#059669"
                                checkColor="#ffffff"
                                boxSize={20}
                                boxRadius={6}
                                fontSize={14}
                                bounce={0.22}
                                strikeLag={0.12}
                                doneOpacity={0.55}
                                strike="left"
                              />
                            </div>
                            <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-100/90 px-2.5 py-0.5 text-xs font-medium text-emerald-900">
                              Confirmed
                            </span>
                          </li>
                        ))}
                        {openItems.map((i) => (
                          <li
                            key={`chk-${i.id}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-1.5 text-sm sm:flex-nowrap sm:gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <SpringCheck
                                label={`${i.text}: to be confirmed`}
                                checked={Boolean(checkedChecklist[i.id])}
                                onChange={(checked) =>
                                  setCheckedChecklist((prev) => ({ ...prev, [i.id]: checked }))
                                }
                                color="#1c1917"
                                fillColor="#1c1917"
                                checkColor="#ffffff"
                                boxSize={20}
                                boxRadius={6}
                                fontSize={14}
                                bounce={0.22}
                                strikeLag={0.12}
                                doneOpacity={0.55}
                                strike="left"
                              />
                            </div>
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
                              <div className="-mt-1 shrink-0">
                                <SpringCheck
                                  label=""
                                  strike="none"
                                  checked={q.included}
                                  onChange={(checked) =>
                                    handleQuestionUpdate(q.id, { included: checked })
                                  }
                                  ariaLabel="Include question in client message"
                                  color="#1c1917"
                                  fillColor="#0c0a09"
                                  checkColor="#ffffff"
                                  boxSize={20}
                                  boxRadius={6}
                                  bounce={0.2}
                                />
                              </div>
                              <div className="min-w-0 flex-1 space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.classes}`}
                                  >
                                    {badge.text}
                                  </span>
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

                    {/* Tab 5: Risks */}
                    <div
                      role="tabpanel"
                      aria-labelledby="tab-risks"
                      hidden={activeTab !== "risks"}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="font-serif text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-600">
                            Risks &amp; implied needs
                          </h3>
                          <p className="mt-1 text-sm text-stone-600">
                            Contradictions or unstated technical and legal needs spotted in the request.
                          </p>
                        </div>
                        {!isRisksLoading && hasResult && !isMockPreview && (
                          <button
                            type="button"
                            onClick={() =>
                              void fetchRisks((analyzedText || requestText).trim(), items)
                            }
                            className="inline-flex items-center rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                          >
                            Rescan risks
                          </button>
                        )}
                      </div>

                      {isRisksLoading ? (
                        <div
                          role="status"
                          className="flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-4 text-sm text-stone-700"
                        >
                          <span
                            aria-hidden="true"
                            className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-stone-300 border-t-stone-800"
                          />
                          <span>Scanning for contradictions and implied needs…</span>
                        </div>
                      ) : risksError ? (
                        <div
                          role="alert"
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                        >
                          <span>{risksError}</span>
                          <button
                            type="button"
                            onClick={() =>
                              void fetchRisks((analyzedText || requestText).trim(), items)
                            }
                            className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-900 transition hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-900"
                          >
                            Try again
                          </button>
                        </div>
                      ) : riskFindings.length === 0 ? (
                        <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 text-sm text-stone-600">
                          No contradictions or missing implied needs found.
                        </div>
                      ) : (
                        <ul className="space-y-3">
                          {riskFindings.map((finding) => {
                            const sev = SEVERITY_BADGE[finding.severity];
                            return (
                              <li
                                key={finding.id}
                                className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/60 p-4"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${sev.classes}`}
                                  >
                                    {sev.text}
                                  </span>
                                  <span className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-xs font-medium text-stone-700">
                                    {KIND_LABEL[finding.kind]}
                                  </span>
                                </div>

                                <h4 className="font-serif text-sm font-semibold text-stone-900">
                                  {finding.title}
                                </h4>

                                {finding.quote && (
                                  <blockquote className="rounded-lg border border-stone-200/80 bg-white px-3 py-2 text-xs italic leading-relaxed text-stone-700">
                                    &ldquo;{finding.quote}&rdquo;
                                  </blockquote>
                                )}

                                <p className="text-sm leading-relaxed text-stone-700">
                                  {finding.reason}
                                </p>

                                {finding.question && (
                                  <div className="flex flex-col gap-2 rounded-lg border border-stone-200/80 bg-white p-3 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="min-w-0 flex-1">
                                      <p className="text-[11px] font-semibold tracking-wider uppercase text-stone-500">
                                        Question for client
                                      </p>
                                      <p className="mt-1 text-sm text-stone-900">
                                        {finding.question}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => copyText("Risk question", finding.question)}
                                      className="shrink-0 self-start rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-800 transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                                    >
                                      Copy question
                                    </button>
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </main>

      {hasResult && (
        <section className="hidden print:block p-2 text-stone-900" aria-label="Printable brief">
          <div className="border-b border-stone-300 pb-3">
            <h1 className="font-serif text-2xl font-normal text-stone-950">BriefReady — Project Brief</h1>
            <p className="mt-1 text-xs text-stone-500">Generated from client request</p>
          </div>

          <div className="print-avoid-break mt-4">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-stone-500">Summary</h2>
            <p className="mt-1 text-sm leading-relaxed text-stone-900">
              {summary || "Summary not available."}
            </p>
          </div>

          <div className="print-avoid-break mt-5 grid grid-cols-2 gap-4">
            <div>
              <h2 className="text-xs font-semibold tracking-wider uppercase text-emerald-900">
                Confirmed scope ({confirmedItems.length})
              </h2>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-stone-800">
                {confirmedItems.length ? (
                  confirmedItems.map((i) => <li key={`pr-c-${i.id}`}>{i.text}</li>)
                ) : (
                  <li>None confirmed yet</li>
                )}
              </ul>
            </div>
            <div>
              <h2 className="text-xs font-semibold tracking-wider uppercase text-amber-900">
                To be confirmed ({openItems.length})
              </h2>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-stone-800">
                {openItems.length ? (
                  openItems.map((i) => <li key={`pr-o-${i.id}`}>{i.text} (To be confirmed)</li>)
                ) : (
                  <li>None</li>
                )}
              </ul>
            </div>
          </div>

          <div className="print-avoid-break mt-5">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-stone-500">
              Deliverables checklist
            </h2>
            <ul className="mt-1.5 space-y-1 text-sm text-stone-800">
              {confirmedItems.map((i) => (
                <li key={`pr-chk-c-${i.id}`}>[Confirmed] {i.text}</li>
              ))}
              {openItems.map((i) => (
                <li key={`pr-chk-o-${i.id}`}>[To confirm] {i.text}: to be confirmed</li>
              ))}
            </ul>
          </div>

          <div className="print-avoid-break mt-5">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-stone-500">
              Client questions
            </h2>
            <ol className="mt-1.5 list-decimal space-y-1.5 pl-4 text-sm text-stone-800">
              {questions
                .filter((q) => q.included && q.question.trim())
                .map((q) => (
                  <li key={`pr-q-${q.id}`}>
                    <strong>[{PRIORITY_BADGE[q.priority].text}]</strong> {q.question.trim()}
                  </li>
                ))}
            </ol>
          </div>
        </section>
      )}
    </div>
  );
}
