import type {
  AnalysisResult,
  Brief,
  ChecklistItem,
  ClientQuestion,
  Priority,
  ReviewItem,
  VagueTerm,
} from "@/lib/types";

export type RequestType = "software" | "creative";

const SOFTWARE_TYPE_PATTERN =
  /\b(?:websites?|web\s*apps?|mobile\s*apps?|apps?|portals?|software|dashboards?|admin\s*panels?|e-?commerce|landing\s*pages?|sites?)\b/i;
const CREATIVE_TYPE_PATTERN =
  /\b(?:logos?|posters?|designs?|video\s*edit(?:ing)?|videos?|reels?|thumbnails?|flyers?|banners?|brochures?|social\s*posts?|instagram\s*posts?|graphics?|branding)\b/i;

export const getRequestType = (request: string): RequestType =>
  CREATIVE_TYPE_PATTERN.test(request) && !SOFTWARE_TYPE_PATTERN.test(request)
    ? "creative"
    : "software";

export const DECISION_CATEGORIES = [
  "pages",
  "feature",
  "formats",
  "revisions",
  "deadline",
  "content",
  "budget",
  "done",
] as const;

export type DecisionCategory = (typeof DECISION_CATEGORIES)[number];

export interface DecisionSpec {
  category: DecisionCategory;
  text: string;
  question: string;
  priority: Priority;
}

// Key decisions to ask about when they are not already confirmed
export const SOFTWARE_DECISIONS: DecisionSpec[] = [
  { category: "pages", text: "Pages or screens needed", question: "How many pages or screens do you need, and which ones?", priority: "blocking" },
  { category: "feature", text: "Required features", question: "Which features must be ready in the first version?", priority: "blocking" },
  { category: "deadline", text: "Deadline", question: "What is your deadline (exact date)?", priority: "blocking" },
  { category: "content", text: "Who provides text, images and logo", question: "Who will provide the text, images and logo?", priority: "important" },
  { category: "budget", text: "Project budget", question: "What is your estimated budget or budget range?", priority: "important" },
  { category: "done", text: "Definition of done", question: "How will we both know the work is finished and accepted?", priority: "important" },
];

export const CREATIVE_DECISIONS: DecisionSpec[] = [
  { category: "formats", text: "Deliverable formats and sizes", question: "What sizes, aspect ratios, or file formats do you need (for example print size or 9:16 Reels)?", priority: "blocking" },
  { category: "content", text: "Brand assets and content owner", question: "Who will provide the brand assets, text, raw clips, or photos?", priority: "blocking" },
  { category: "deadline", text: "Deadline", question: "What is your deadline (exact date)?", priority: "blocking" },
  { category: "revisions", text: "Number of revisions", question: "How many design concepts or revision rounds should be included?", priority: "important" },
  { category: "budget", text: "Project budget", question: "What is your estimated budget or budget range?", priority: "important" },
  { category: "done", text: "Definition of done", question: "How will we both know the final files are finished and accepted?", priority: "important" },
];

export const getKeyDecisions = (requestType: RequestType): DecisionSpec[] =>
  requestType === "creative" ? CREATIVE_DECISIONS : SOFTWARE_DECISIONS;

const EXPLICIT_SIZE_OR_FORMAT_PATTERN =
  /\b\d+(?:\.\d+)?\s*(?:px|pixels?|mm|cm|in(?:ch(?:es)?)?|ft|pt|dpi)\b|\b\d{2,5}\s*[x×*]\s*\d{2,5}\b|\b(?:a[0-6]|letter|legal|tabloid)\b|\b\d{1,2}\s*:\s*\d{1,2}\b(?!\s*(?:am|pm)\b)|\b(?:480p|720p|1080p|1440p|2160p|2k|4k|8k|full\s*hd|uhd)\b|\b(?:png|jpe?g|pdf|svg|mp4|mov|avi|webm|gif|webp|eps|psd|tiff?|cdr|indd)\b|\.(?:ai|psd|eps|svg|png|jpe?g|pdf|mp4|mov)\b/i;

const CHANNEL_MENTION_PATTERN =
  /\b(?:instagram|insta|ig|facebook|fb|youtube|yt|linkedin|twitter|tiktok|whatsapp|social\s*media|reels?|stories|story|print(?:ing|ed)?|standee|hoarding|billboard)\b/i;

const EXPLICIT_PAGE_COUNT_PATTERN =
  /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|single|multi)[- ]?(?:pages?|screens?|sections?|views?|tabs?)\b|\blanding\s*page\b/i;

const NAMED_PAGE_OR_SCREEN_SOURCE =
  "\\b(?:home\\s*(?:page|screen)?|about\\s*(?:us)?|contact\\s*(?:us)?|pricing|products?\\s*(?:page|list)|services?\\s*(?:page)?|gallery|portfolio|faq|blog|cart|checkout|login|sign[\\s-]?in|sign[\\s-]?up|profile|account|dashboard|admin\\s*panel|settings|onboarding)\\b";

export const hasExplicitSizeOrFormat = (text: string): boolean =>
  EXPLICIT_SIZE_OR_FORMAT_PATTERN.test(text);

export const hasExplicitPagesOrScreens = (text: string): boolean => {
  if (EXPLICIT_PAGE_COUNT_PATTERN.test(text)) return true;
  const matches = text.match(new RegExp(NAMED_PAGE_OR_SCREEN_SOURCE, "gi")) ?? [];
  const unique = new Set(matches.map((m) => norm(m).replace(/\s*(?:page|screen|list)$/i, "")));
  return unique.size >= 2;
};

const buildChannelUsageText = (text: string): string => {
  const hasInsta = /\b(?:instagram|insta|ig)\b/i.test(text);
  const hasPrint = /\bprint(?:ing|ed)?\b/i.test(text);
  if (hasInsta && hasPrint) return "Used on Instagram and in print";
  if (hasInsta) return "Used on Instagram";
  if (hasPrint) return "Used for printing";
  return "Intended usage channels specified";
};

const getChannelFormatsFallback = (
  sourceText: string,
): { text: string; question: string; priority: Priority } | null => {
  const hasInsta = /\b(?:instagram|insta|ig)\b/i.test(sourceText);
  const hasPrint = /\bprint(?:ing|ed)?\b/i.test(sourceText);
  if (hasInsta && hasPrint) {
    return {
      text: "Final sizes and file formats",
      question: "What print size and what Instagram post or story size do you need, and which file formats (PNG, PDF, etc.)?",
      priority: "important",
    };
  }
  if (hasInsta) {
    return {
      text: "Final sizes and file formats",
      question: "What Instagram post, story, or reel size do you need, and which file formats (PNG, JPG, etc.)?",
      priority: "important",
    };
  }
  if (hasPrint) {
    return {
      text: "Final sizes and file formats",
      question: "What print size (for example A3, A4, or exact dimensions) and which file formats (PDF, PNG, etc.) do you need?",
      priority: "important",
    };
  }
  if (CHANNEL_MENTION_PATTERN.test(sourceText)) {
    return {
      text: "Final sizes and file formats",
      question: "What exact sizes, aspect ratios, and file formats (PNG, PDF, MP4, etc.) do you need?",
      priority: "important",
    };
  }
  return null;
};

// Check deadline before done so "when do you need this finished" maps to deadline
const DECISION_QUESTION_ORDER: DecisionCategory[] = [
  "deadline",
  "pages",
  "feature",
  "formats",
  "revisions",
  "content",
  "budget",
  "done",
];

const DECISION_QUESTION_PATTERNS: Record<DecisionCategory, RegExp> = {
  deadline: /\b(?:deadline|due\s*date|exact\s*date|launch\s*date|target\s*date|completion\s*date|timeline|timeframe|how\s*soon|how\s*fast|by\s*when)\b|\bwhen\b.*\b(?:need|want|launch|ready|live|finish|finished|complete|start|post|deliver)\b/i,
  pages: /\b(?:pages?|screens?|page\s*names?|sections?)\b/i,
  feature: /\b(?:features?|functionality)\b/i,
  formats: /\b(?:formats?|sizes?|dimensions?|aspect\s*ratios?|resolution|print\s*size|file\s*types?|a3|a4|9:16|16:9)\b/i,
  revisions: /\b(?:revisions?|revision\s*rounds?|concepts?|iterations?)\b/i,
  content: /\b(?:content|copy|text|images?|photos?|logo|raw\s*(?:clips?|footage|videos?)|assets?)\b/i,
  budget: /\b(?:budget|cost|price|pricing|spend|investment)\b/i,
  done: /\b(?:definition\s*of\s*done|accepted|acceptance|sign[- ]?off|considered\s+(?:done|finished|complete))\b/i,
};

export const decisionCategory = (category?: string): DecisionCategory | undefined => {
  const normalized = category?.trim().toLowerCase();
  if (normalized === "features") return "feature";
  if (normalized === "format" || normalized === "size" || normalized === "sizes") return "formats";
  if (normalized === "revision") return "revisions";
  return DECISION_CATEGORIES.find((decision) => decision === normalized);
};

// Rule layer: vague English and Hinglish words that hide a decision
export const VAGUE_WORDS: Record<string, string> = {
  modern: "Means different things to different people.",
  simple: "Needs a clear scope.",
  quickly: "Needs an exact date.",
  jaldi: "Needs an exact date.",
  asap: "Needs an exact date.",
  soon: "Needs an exact date.",
  flexible: "Needs a budget number or range.",
  nice: "Needs examples or references.",
  clean: "Needs examples or references.",
  professional: "Needs examples or references.",
  attractive: "Needs examples or references.",
  "user-friendly": "Needs specific usability goals.",
  fast: "Needs a measurable target.",
  cheap: "Needs a budget number.",
  sasta: "Needs a budget number or range.",
  mast: "Needs examples or specific visual references.",
  badhiya: "Needs a clear quality standard or examples.",
  achha: "Needs a clear quality standard or examples.",
  thoda: "Needs an exact quantity or scope.",
  better: "Needs a clear comparison.",
  good: "Needs a clear standard.",
};

export const norm = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

export const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const verifyQuote = (quote: string, sourceText: string): boolean => {
  const nQuote = norm(quote);
  if (!nQuote) return false;
  return norm(sourceText).includes(nQuote);
};

export const quoteContainsTerm = (quote: string, term: string): boolean => {
  const nQuote = norm(quote);
  const nTerm = norm(term);
  if (!nQuote || !nTerm) return false;
  const escaped = escapeRegExp(nTerm);
  // Word boundaries prevent partial matches such as "good" matching "goods"
  const prefix = /^[a-z0-9]/i.test(nTerm) ? "\\b" : "";
  const suffix = /[a-z0-9]$/i.test(nTerm) ? "\\b" : "";
  return new RegExp(`${prefix}${escaped}${suffix}`, "i").test(nQuote);
};

export const detectVagueTerms = (
  sourceText: string,
  aiTerms: { term?: string; reason?: string }[] = [],
): VagueTerm[] => {
  const nSource = norm(sourceText);
  const vagueTerms: VagueTerm[] = [];

  for (const v of aiTerms) {
    if (v.term && nSource.includes(norm(v.term)) && !vagueTerms.some((x) => norm(x.term) === norm(v.term!))) {
      vagueTerms.push({ term: v.term, reason: v.reason ?? "" });
    }
  }
  for (const [term, reason] of Object.entries(VAGUE_WORDS)) {
    const found = new RegExp(`\\b${escapeRegExp(term)}\\b`, "i").test(sourceText);
    if (found && !vagueTerms.some((x) => norm(x.term) === term)) {
      vagueTerms.push({ term, reason });
    }
  }
  return vagueTerms;
};

export const findVagueTermInQuote = (quote: string, vagueTerms: VagueTerm[]): VagueTerm | undefined =>
  vagueTerms.find((v) => quoteContainsTerm(quote, v.term));

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "how", "i", "in", "is", "it",
  "my", "need", "needed", "needs", "not", "of", "on", "or", "our", "should", "specific", "stated",
  "that", "the", "their", "this", "to", "what", "who", "will", "with", "work",
]);

const stemWord = (w: string): string =>
  w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w;

export const contentTokens = (text: string): string[] =>
  norm(text)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(" ")
    .map(stemWord)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

// True when a "Missing" item merely repeats things already stated in the request
export const isAlreadyMentionedInRequest = (itemText: string, request: string, minRatio = 0.6): boolean => {
  const itemTokens = contentTokens(itemText);
  if (itemTokens.length === 0) return false;
  const reqTokens = new Set(contentTokens(request));
  const matched = itemTokens.filter((token) => reqTokens.has(token));
  return matched.length >= Math.min(2, itemTokens.length) && matched.length / itemTokens.length >= minRatio;
};

export const questionDecisions = (
  question: Pick<ClientQuestion, "question" | "relatesTo">,
  items: ReviewItem[],
): DecisionCategory[] => {
  const matches = new Set<DecisionCategory>();
  const relatedCategory = decisionCategory(items.find((i) => i.id === question.relatesTo)?.category);
  if (relatedCategory) matches.add(relatedCategory);
  for (const decision of DECISION_QUESTION_ORDER) {
    if (DECISION_QUESTION_PATTERNS[decision].test(question.question)) {
      matches.add(decision);
    }
  }
  return [...matches];
};

// Build a simple client question when an unclear item has no matching question yet
export const buildUnclearQuestion = (item: ReviewItem, decisions: DecisionSpec[]): ClientQuestion => {
  const decision = decisionCategory(item.category);
  const spec = decision ? decisions.find((d) => d.category === decision) : undefined;
  if (spec) {
    return { question: spec.question, priority: spec.priority, relatesTo: item.id };
  }
  const combined = `${item.text} ${item.quote}`.toLowerCase();
  if (/\b(?:payment|pay|checkout|upi|cod|cash)\b/.test(combined)) {
    return {
      question: "How should customers pay (online via UPI/card, cash on delivery, or both)?",
      priority: "blocking",
      relatesTo: item.id,
    };
  }
  if (/\b(?:style|look|design|modern|clean|trendy|attractive|stylish|professional|creative|mast|badhiya|achha)\b/.test(combined)) {
    return {
      question: "Can you share 1 or 2 example links or references for the style you want?",
      priority: "important",
      relatesTo: item.id,
    };
  }
  return {
    question: `Can you clarify what you mean by "${item.quote || item.text}"?`,
    priority: "important",
    relatesTo: item.id,
  };
};

export interface RawQuestionInput {
  question?: string;
  priority?: string;
  relatesTo?: string;
}

const nextUniqueId = (items: ReviewItem[], base: string): string => {
  const used = new Set(items.map((i) => i.id));
  if (!used.has(base)) return base;
  let suffix = 1;
  while (used.has(`${base}_${suffix}`)) suffix += 1;
  return `${base}_${suffix}`;
};

const nextUniqueDecisionId = (items: ReviewItem[], index: number): string =>
  // Avoid ID collisions when /api/update passes existing k* or custom item IDs
  nextUniqueId(items, `k${index + 1}`);

const isChannelOnlyItem = (item: ReviewItem): boolean =>
  CHANNEL_MENTION_PATTERN.test(`${item.text} ${item.quote}`) &&
  !hasExplicitSizeOrFormat(`${item.text} ${item.quote}`) &&
  !/\b(?:logo|poster|flyer|banner|brochure|video|reel|thumbnail|website|app)\b/i.test(item.text);

const hasAnyVagueWord = (quote: string): boolean =>
  Object.keys(VAGUE_WORDS).some((term) => quoteContainsTerm(quote, term));

const extractCleanChannelQuote = (quote: string, sourceText: string): string => {
  if (!hasAnyVagueWord(quote) && verifyQuote(quote, sourceText)) return quote;
  const match = quote.match(
    /\b(?:instagram(?:\s+(?:post|posts|reels?|stories|story|page|and\s+print(?:ing)?))?|print(?:ing|ed)?|social\s*media|youtube|facebook)\b/i,
  );
  if (match && verifyQuote(match[0], sourceText)) return match[0];
  return "";
};

const extractChannelSentence = (sourceText: string): string => {
  const sentences = sourceText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const found = sentences.find((s) => CHANNEL_MENTION_PATTERN.test(s) && verifyQuote(s, sourceText)) ?? "";
  return found ? extractCleanChannelQuote(found, sourceText) : "";
};

export const finalizeItemsAndQuestions = (opts: {
  items: ReviewItem[];
  rawQuestions?: RawQuestionInput[];
  requestType: RequestType;
  keyDecisions: DecisionSpec[];
  sourceText?: string;
  openQuestionsOnly?: boolean;
}): { items: ReviewItem[]; questions: ClientQuestion[] } => {
  const items = opts.items.map((item) => ({ ...item }));
  const sourceText = opts.sourceText;
  let channelFallback: { text: string; question: string; priority: Priority } | null = null;

  // Enforce strict coverage for key decisions when sourceText is supplied (initial analysis)
  if (sourceText !== undefined) {
    if (opts.requestType === "creative" && !hasExplicitSizeOrFormat(sourceText)) {
      channelFallback = getChannelFormatsFallback(sourceText);
      let keptChannelItem = items.find(
        (i) => decisionCategory(i.category) !== "formats" && i.label === "confirmed" && isChannelOnlyItem(i),
      );
      if (keptChannelItem && channelFallback) {
        keptChannelItem.text = buildChannelUsageText(`${keptChannelItem.quote} ${sourceText}`);
      }

      for (let idx = 0; idx < items.length; idx += 1) {
        const item = items[idx];
        if (decisionCategory(item.category) !== "formats") continue;

        const mentionsChannel = CHANNEL_MENTION_PATTERN.test(`${item.quote} ${item.text}`);
        if (item.label !== "confirmed" && !(item.label === "unclear" && mentionsChannel)) {
          continue;
        }

        const originalQuote = item.quote;
        item.label = "missing";
        item.text = "Final sizes and file formats";
        item.quote = "";
        item.reason = mentionsChannel
          ? "Channels were mentioned, but exact sizes, aspect ratios, and file formats were not specified."
          : "Exact sizes, aspect ratios, or file formats were not specified.";

        if (originalQuote && mentionsChannel && !keptChannelItem) {
          const cleanQuote = extractCleanChannelQuote(originalQuote, sourceText);
          if (cleanQuote) {
            const channelItem: ReviewItem = {
              id: nextUniqueId(items, `${item.id}_channel`),
              category: "other",
              label: "confirmed",
              text: buildChannelUsageText(`${cleanQuote} ${sourceText}`),
              quote: cleanQuote,
              reason: "Intended usage channels are stated.",
            };
            items.splice(idx + 1, 0, channelItem);
            keptChannelItem = channelItem;
            idx += 1;
          }
        }
      }

      // If both Instagram and print are mentioned in the request but AI omitted a separate channel item, extract its exact sentence
      if (!keptChannelItem && /\b(?:instagram|insta|ig)\b/i.test(sourceText) && /\bprint(?:ing|ed)?\b/i.test(sourceText)) {
        const channelQuote = extractChannelSentence(sourceText);
        if (channelQuote) {
          const channelItem: ReviewItem = {
            id: nextUniqueId(items, "c_channel"),
            category: "other",
            label: "confirmed",
            text: "Used on Instagram and in print",
            quote: channelQuote,
            reason: "Intended usage channels are stated.",
          };
          items.push(channelItem);
          keptChannelItem = channelItem;
        }
      }

      // Deduplicate extra channel-only confirmed items if AI emitted more than one
      if (keptChannelItem) {
        for (let idx = items.length - 1; idx >= 0; idx -= 1) {
          const item = items[idx];
          if (item.id !== keptChannelItem.id && item.label === "confirmed" && isChannelOnlyItem(item)) {
            items.splice(idx, 1);
          }
        }
      }
    }

    if (opts.requestType === "software" && !hasExplicitPagesOrScreens(sourceText)) {
      for (const item of items) {
        if (decisionCategory(item.category) !== "pages" || item.label !== "confirmed") continue;
        const combined = `${item.text} ${item.quote}`;
        const talksAboutPages = /\b(?:pages?|screens?|sections?|views?|tabs?)\b/i.test(combined);
        if (talksAboutPages) {
          item.label = "missing";
          item.text = "Pages or screens needed";
          item.quote = "";
          item.reason = "Number or names of pages/screens were not specified.";
        } else {
          // Preserve verified feature requirements that Gemini mislabelled under "pages"
          item.category = "feature";
        }
      }
    }
  }

  const questions: ClientQuestion[] = [];
  const itemById = new Map(items.map((i) => [i.id, i]));
  const confirmedDecisions = new Set<DecisionCategory>(
    DECISION_CATEGORIES.filter((category) =>
      items.some((i) => decisionCategory(i.category) === category && i.label === "confirmed"),
    ),
  );

  for (const q of opts.rawQuestions ?? []) {
    if (!q.question?.trim()) continue;
    const relatesTo = q.relatesTo && itemById.has(q.relatesTo) ? q.relatesTo : undefined;
    if (opts.openQuestionsOnly && relatesTo && itemById.get(relatesTo)?.label === "confirmed") {
      continue;
    }

    const decisions = questionDecisions({ question: q.question, relatesTo }, items);
    if (
      opts.requestType === "creative" &&
      decisions.some((d) => d === "pages" || d === "feature") &&
      !decisions.some((d) => d !== "pages" && d !== "feature")
    ) {
      continue;
    }
    // Replace generic AI formats-only questions when we have the channel-specific sizes/formats question
    if (
      channelFallback &&
      !confirmedDecisions.has("formats") &&
      decisions.length === 1 &&
      decisions[0] === "formats"
    ) {
      continue;
    }
    const priority = (["blocking", "important", "nice"] as Priority[]).includes(q.priority as Priority)
      ? (q.priority as Priority)
      : "important";
    const resolvedPriority = decisions.includes("deadline") ? "blocking" : priority;
    const allDecisionsConfirmed =
      decisions.length > 0 && decisions.every((d) => confirmedDecisions.has(d));

    if (opts.openQuestionsOnly ? allDecisionsConfirmed : resolvedPriority === "blocking" && allDecisionsConfirmed) {
      continue;
    }
    questions.push({
      question: q.question.trim(),
      priority: resolvedPriority,
      relatesTo,
    });
  }

  // Key-decision fallback: ensure every unconfirmed key decision has an item and a question
  opts.keyDecisions.forEach((k, n) => {
    const existingItem = items.find((i) => decisionCategory(i.category) === k.category);
    if (existingItem?.label === "confirmed") return;

    const useChannelFormats = k.category === "formats" && channelFallback !== null;
    const fallbackText = useChannelFormats ? channelFallback!.text : k.text;
    const fallbackQuestion = useChannelFormats ? channelFallback!.question : k.question;
    const fallbackPriority = useChannelFormats ? channelFallback!.priority : k.priority;

    const itemId = existingItem?.id ?? nextUniqueDecisionId(items, n);
    if (!existingItem) {
      items.push({
        id: itemId,
        category: k.category,
        label: "missing",
        text: fallbackText,
        quote: "",
        reason: "Not mentioned in the request.",
      });
    } else if (useChannelFormats && existingItem.label === "missing") {
      existingItem.text = fallbackText;
    }
    const alreadyAsked = questions.some((q) => questionDecisions(q, items).includes(k.category));
    if (!alreadyAsked) {
      questions.push({ question: fallbackQuestion, priority: fallbackPriority, relatesTo: itemId });
    }
  });

  // Ensure every unclear item has a client question
  for (const item of items) {
    if (item.label !== "unclear") continue;
    const itemDecision = decisionCategory(item.category);
    const itemTokens = contentTokens(`${item.text} ${item.quote}`);
    const alreadyCovered = questions.some((q) => {
      if (q.relatesTo === item.id) return true;
      if (itemDecision && questionDecisions(q, items).includes(itemDecision)) return true;
      if (itemTokens.length === 0) return false;
      const qTokens = new Set(contentTokens(q.question));
      const overlap = itemTokens.filter((t) => qTokens.has(t)).length;
      return overlap >= Math.min(2, itemTokens.length);
    });
    if (!alreadyCovered) {
      questions.push(buildUnclearQuestion(item, opts.keyDecisions));
    }
  }

  // De-duplicate questions per decision (for example never ask deadline twice) and by text
  const order: Record<Priority, number> = { blocking: 0, important: 1, nice: 2 };
  const uniqueQuestions: ClientQuestion[] = [];
  const decisionQuestionIndexes = new Map<DecisionCategory, number>();
  const seenQuestionText = new Set<string>();

  for (const question of questions) {
    const qKey = norm(question.question);
    if (!qKey || seenQuestionText.has(qKey)) continue;

    const decisions = questionDecisions(question, items);
    const normalizedQuestion = decisions.includes("deadline")
      ? { ...question, priority: "blocking" as const }
      : question;
    if (decisions.length === 0) {
      seenQuestionText.add(qKey);
      uniqueQuestions.push(normalizedQuestion);
      continue;
    }

    const existingIndexes = decisions
      .map((d) => decisionQuestionIndexes.get(d))
      .filter((idx): idx is number => idx !== undefined);
    if (existingIndexes.length === 0) {
      const nextIdx = uniqueQuestions.length;
      for (const d of decisions) decisionQuestionIndexes.set(d, nextIdx);
      seenQuestionText.add(qKey);
      uniqueQuestions.push(normalizedQuestion);
    } else if (existingIndexes.length === 1 && decisions.length === 1) {
      const existingIndex = existingIndexes[0];
      if (order[normalizedQuestion.priority] < order[uniqueQuestions[existingIndex].priority]) {
        uniqueQuestions[existingIndex] = normalizedQuestion;
        seenQuestionText.add(qKey);
      }
    }
  }

  // Guarantee every unconfirmed key decision still has at least one question after de-duplication
  opts.keyDecisions.forEach((k, n) => {
    const existingItem = items.find((i) => decisionCategory(i.category) === k.category);
    if (existingItem?.label === "confirmed") return;
    if (!uniqueQuestions.some((q) => questionDecisions(q, items).includes(k.category))) {
      const useChannelFormats = k.category === "formats" && channelFallback !== null;
      uniqueQuestions.push({
        question: useChannelFormats ? channelFallback!.question : k.question,
        priority: useChannelFormats ? channelFallback!.priority : k.priority,
        relatesTo: existingItem?.id ?? nextUniqueDecisionId(items, n),
      });
    }
  });

  uniqueQuestions.sort((a, b) => order[a.priority] - order[b.priority]);
  return { items, questions: uniqueQuestions };
};

export const buildBrief = (summary: string | undefined, items: ReviewItem[]): Brief => {
  const confirmed = items.filter((i) => i.label === "confirmed");
  const open = items.filter((i) => i.label !== "confirmed");
  return {
    summary: summary?.trim() || "Summary not available.",
    confirmed: confirmed.map((i) => i.text),
    toBeConfirmed: open.map((i) => i.text),
  };
};

export const buildChecklist = (items: ReviewItem[]): ChecklistItem[] => {
  const confirmed = items.filter((i) => i.label === "confirmed");
  const open = items.filter((i) => i.label !== "confirmed");
  return [
    ...confirmed.map((i) => ({ text: i.text, status: "confirmed" as const })),
    ...open.map((i) => ({ text: `${i.text}: to be confirmed`, status: "to_confirm" as const })),
  ];
};

export const buildAnalysisResult = (opts: {
  summary?: string;
  items: ReviewItem[];
  vagueTerms: VagueTerm[];
  questions: ClientQuestion[];
}): AnalysisResult => ({
  items: opts.items,
  vagueTerms: opts.vagueTerms,
  questions: opts.questions,
  brief: buildBrief(opts.summary, opts.items),
  checklist: buildChecklist(opts.items),
});
