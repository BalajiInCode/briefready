import { GoogleGenAI } from "@google/genai";

export const GEMINI_TIMEOUT_MS = 25_000;
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODEL = "gemini-3.1-flash-lite";

export class GeminiTimeoutError extends Error {
  constructor() {
    super("Gemini request timed out");
    this.name = "GeminiTimeoutError";
  }
}

export const getGeminiApiKey = (): string | null => {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? key : null;
};

export const missingApiKeyResponse = (): Response =>
  Response.json(
    { error: "The analysis service is temporarily unavailable. Please try again shortly." },
    { status: 502 },
  );

const getErrorStatusCode = (err: unknown): number => {
  if (typeof err !== "object" || err === null) return NaN;
  const maybe = err as { status?: unknown; code?: unknown };
  const code = Number(maybe.status ?? maybe.code);
  return Number.isFinite(code) ? code : NaN;
};

export const isTimeoutFailure = (err: unknown): boolean => {
  if (err instanceof GeminiTimeoutError) return true;
  if (err instanceof Error) {
    const name = err.name.toLowerCase();
    const msg = err.message.toLowerCase();
    if (name === "aborterror" || name === "timeouterror" || name === "geminitimeouterror") return true;
    if (msg.includes("timed out") || msg.includes("timeout") || msg.includes("aborted")) return true;
  }
  return getErrorStatusCode(err) === 504;
};

export const isTransientFailure = (err: unknown): boolean => {
  // Never retry a full 25s timeout so a single user request cannot stall for 50s+
  if (isTimeoutFailure(err)) return false;
  if (err instanceof SyntaxError) return true;
  const code = getErrorStatusCode(err);
  if ([429, 500, 502, 503].includes(code)) return true;
  const text = err instanceof Error ? err.message.toUpperCase() : "";
  return (
    text.includes("429") ||
    text.includes("500") ||
    text.includes("502") ||
    text.includes("503") ||
    text.includes("RESOURCE_EXHAUSTED") ||
    text.includes("UNAVAILABLE") ||
    text.includes("INTERNAL") ||
    text.includes("INVALID_JSON")
  );
};

// Map upstream Gemini errors to safe HTTP statuses without exposing raw error details
export const getUpstreamErrorResponse = (err: unknown): { status: number; message: string } => {
  if (isTimeoutFailure(err)) {
    return {
      status: 504,
      message: "The AI service took too long to respond. Please try again.",
    };
  }
  const code = getErrorStatusCode(err);
  const text = err instanceof Error ? err.message.toUpperCase() : "";

  if (code === 429 || text.includes("429") || text.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Too many analysis requests right now. Please wait a minute and try again.",
    };
  }
  return {
    status: 502,
    message: "The AI service had a problem processing this request. Please try again.",
  };
};

export interface GeminiJsonCallOptions {
  apiKey: string;
  systemInstruction: string;
  contents: string;
  responseSchema: unknown;
  model?: string;
  timeoutMs?: number;
  logLabel?: string;
}

const isModelOverloadError = (err: unknown): boolean => {
  const code = getErrorStatusCode(err);
  if (code === 429 || code === 503) return true;
  const text = err instanceof Error ? err.message.toUpperCase() : "";
  return text.includes("503") || text.includes("UNAVAILABLE") || text.includes("429") || text.includes("RESOURCE_EXHAUSTED");
};

const callOnce = async <T>(opts: GeminiJsonCallOptions, modelOverride?: string): Promise<T> => {
  const ai = new GoogleGenAI({ apiKey: opts.apiKey });
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort(new GeminiTimeoutError());
  }, opts.timeoutMs ?? GEMINI_TIMEOUT_MS);

  const model = modelOverride ?? opts.model ?? (process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL);

  try {
    const res = await ai.models.generateContent({
      model,
      contents: opts.contents,
      config: {
        systemInstruction: opts.systemInstruction,
        responseMimeType: "application/json",
        responseSchema: opts.responseSchema,
        temperature: 0,
        abortSignal: controller.signal,
      },
    });
    const parsed: unknown = JSON.parse(res.text ?? "");
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new SyntaxError("INVALID_JSON_OBJECT");
    }
    return parsed as T;
  } catch (err) {
    // Track timeout explicitly because fetch/SDK wrappers may replace signal.reason with a generic AbortError
    if (timedOut) {
      throw new GeminiTimeoutError();
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
};

export const callGeminiJson = async <T>(
  opts: GeminiJsonCallOptions,
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> => {
  const label = opts.logLabel ?? "Gemini API";
  const primaryModel = opts.model ?? (process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL);
  try {
    const data = await callOnce<T>(opts, primaryModel);
    return { ok: true, data };
  } catch (firstError) {
    if (!isTransientFailure(firstError)) {
      console.error(`${label} upstream failure:`, firstError);
      const mapped = getUpstreamErrorResponse(firstError);
      return { ok: false, response: Response.json({ error: mapped.message }, { status: mapped.status }) };
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
    // If the default model is hitting a 503/429 demand spike, retry on the fast lite fallback model
    const retryModel =
      isModelOverloadError(firstError) && primaryModel === DEFAULT_MODEL ? FALLBACK_MODEL : primaryModel;
    try {
      const data = await callOnce<T>(opts, retryModel);
      return { ok: true, data };
    } catch (secondError) {
      console.error(`${label} upstream failure after retry:`, secondError);
      const mapped = getUpstreamErrorResponse(secondError);
      return { ok: false, response: Response.json({ error: mapped.message }, { status: mapped.status }) };
    }
  }
};
