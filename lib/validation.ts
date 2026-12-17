import type { Label, ReviewItem } from "@/lib/types";

const MAX_ITEMS = 40;
const VALID_LABELS: ReadonlySet<Label> = new Set(["confirmed", "unclear", "missing"]);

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

export const validateItemsArray = (
  rawItems: unknown,
): { ok: true; items: ReviewItem[] } | { ok: false; response: Response } => {
  if (!Array.isArray(rawItems)) {
    return {
      ok: false,
      response: Response.json({ error: "Field 'items' must be an array." }, { status: 400 }),
    };
  }
  if (rawItems.length > MAX_ITEMS) {
    return {
      ok: false,
      response: Response.json({ error: `Too many items (max ${MAX_ITEMS}).` }, { status: 400 }),
    };
  }

  const items: ReviewItem[] = [];
  const seenIds = new Set<string>();

  for (let idx = 0; idx < rawItems.length; idx += 1) {
    const entry = rawItems[idx];
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      return {
        ok: false,
        response: Response.json({ error: `Item at index ${idx} is invalid.` }, { status: 400 }),
      };
    }

    const candidate = entry as Record<string, unknown>;
    if (
      typeof candidate.id !== "string" ||
      typeof candidate.category !== "string" ||
      typeof candidate.label !== "string" ||
      typeof candidate.text !== "string" ||
      typeof candidate.quote !== "string" ||
      typeof candidate.reason !== "string"
    ) {
      return {
        ok: false,
        response: Response.json(
          { error: `Item at index ${idx} is missing required string fields.` },
          { status: 400 },
        ),
      };
    }

    const id = stripControlChars(candidate.id);
    const category = stripControlChars(candidate.category);
    const text = stripControlChars(candidate.text);
    const quote = stripControlChars(candidate.quote);
    const reason = stripControlChars(candidate.reason);
    const label = candidate.label as Label;

    if (!id || id.length > 100 || !category || category.length > 100 || !text || text.length > 500) {
      return {
        ok: false,
        response: Response.json({ error: `Item at index ${idx} has invalid field values.` }, { status: 400 }),
      };
    }
    if (!VALID_LABELS.has(label)) {
      return {
        ok: false,
        response: Response.json(
          { error: `Item "${id}" has invalid label "${String(candidate.label)}".` },
          { status: 400 },
        ),
      };
    }
    if (quote.length > 1000 || reason.length > 1000) {
      return {
        ok: false,
        response: Response.json({ error: `Item "${id}" exceeds maximum field length.` }, { status: 400 }),
      };
    }
    if (seenIds.has(id)) {
      return {
        ok: false,
        response: Response.json({ error: `Duplicate item id "${id}".` }, { status: 400 }),
      };
    }
    seenIds.add(id);

    items.push({ id, category, label, text, quote, reason });
  }

  return { ok: true, items };
};
