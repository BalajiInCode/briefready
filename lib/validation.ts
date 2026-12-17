// Strip ASCII control characters while preserving tabs and newlines
export const stripControlChars = (value: string): string =>
  value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();

export const hasRealWords = (value: string, minLettersInWord = 2): boolean => {
  const pattern = minLettersInWord <= 1 ? /\p{L}/u : new RegExp(`\\p{L}{${minLettersInWord},}`, "u");
  return pattern.test(value);
};

export const parseJsonObject = async (
  req: Request,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: Response }> => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return {
      ok: false,
      response: Response.json({ error: "Invalid request body. Please send valid JSON." }, { status: 400 }),
    };
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {
      ok: false,
      response: Response.json({ error: "Invalid request body." }, { status: 400 }),
    };
  }
  return { ok: true, data: body as Record<string, unknown> };
};

export interface TextValidationOptions {
  min: number;
  max: number;
  minLettersInWord?: number;
  nonStringError: string;
  emptyError: string;
  shortError: string;
  longError: string;
  noWordsError: string;
}

export const validateTextInput = (
  raw: unknown,
  opts: TextValidationOptions,
): { ok: true; value: string } | { ok: false; response: Response } => {
  if (typeof raw !== "string") {
    return { ok: false, response: Response.json({ error: opts.nonStringError }, { status: 400 }) };
  }
  const cleaned = stripControlChars(raw);
  if (cleaned.length === 0) {
    return { ok: false, response: Response.json({ error: opts.emptyError }, { status: 400 }) };
  }
  if (cleaned.length < opts.min) {
    return { ok: false, response: Response.json({ error: opts.shortError }, { status: 400 }) };
  }
  if (cleaned.length > opts.max) {
    return { ok: false, response: Response.json({ error: opts.longError }, { status: 400 }) };
  }
  if (!hasRealWords(cleaned, opts.minLettersInWord ?? 2)) {
    return { ok: false, response: Response.json({ error: opts.noWordsError }, { status: 400 }) };
  }
  return { ok: true, value: cleaned };
};
