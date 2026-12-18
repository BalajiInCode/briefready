import type { Priority } from "@/lib/types";

export interface ClientLinkQuestion {
  id: string;
  question: string;
  priority: Priority;
}

export interface ClientLinkPayload {
  v: 1;
  questions: ClientLinkQuestion[];
}

const VALID_PRIORITIES: ReadonlySet<Priority> = new Set(["blocking", "important", "nice"]);

export function encodeClientLinkPayload(payload: ClientLinkPayload): string {
  const json = JSON.stringify(payload);
  // Encode UTF-8 bytes safely via encodeURIComponent before btoa, then make base64 URL-safe
  const binary = encodeURIComponent(json).replace(/%([0-9A-F]{2})/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeClientLinkPayload(hash: string): ClientLinkPayload | null {
  try {
    const raw = hash.startsWith("#") ? hash.slice(1) : hash;
    if (!raw) return null;

    const base64 = raw.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const percentEncoded = Array.from(binary, (ch) => `%${ch.charCodeAt(0).toString(16).padStart(2, "0")}`).join("");
    const json = decodeURIComponent(percentEncoded);
    const parsed = JSON.parse(json) as Partial<ClientLinkPayload> | null;

    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return null;
    }

    const questions: ClientLinkQuestion[] = [];
    for (let idx = 0; idx < parsed.questions.length; idx += 1) {
      const q = parsed.questions[idx] as Partial<ClientLinkQuestion> | null;
      if (!q || typeof q.question !== "string" || !q.question.trim()) return null;
      const priority: Priority = VALID_PRIORITIES.has(q.priority as Priority)
        ? (q.priority as Priority)
        : "important";
      questions.push({
        id: typeof q.id === "string" && q.id.trim() ? q.id : `q-${idx}`,
        question: q.question.trim(),
        priority,
      });
    }

    return { v: 1, questions };
  } catch {
    return null;
  }
}
