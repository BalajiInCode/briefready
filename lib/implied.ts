import type { RiskFinding, Severity } from "@/lib/types";
import { verifyQuote } from "@/lib/guardrails";

export interface ImpliedRule {
  id: string;
  severity: Severity;
  title: string;
  trigger: RegExp;
  satisfiedBy?: RegExp;
  reason: string;
  question: string;
}

// Deterministic rules for hidden technical, operational, or vendor work implied by client wording
export const IMPLIED_REQUIREMENT_RULES: ImpliedRule[] = [
  {
    id: "auth-roles",
    severity: "high",
    title: "Authentication and user roles",
    trigger:
      /\b(?:login|sign[\s-]?up|user\s*accounts?|member\s*(?:portal|dashboard|login)|trainer\s*(?:login|updates?|portal)|coordinators?\s*(?:to\s*update|login|access)|admin\s*(?:panel|dashboard)|dashboard|role[\s-]?based)\b/i,
    satisfiedBy:
      /\b(?:otp|google\s*login|oauth|email\s*(?:and|\/)\s*password|sso|magic\s*link|public\s*only)\b/i,
    reason:
      "Separate member, trainer, coordinator, or admin workflows imply login flows, password/OTP handling, and access permissions.",
    question:
      "How should users log in (email/password, OTP, or Google) and which actions should each role be allowed to perform?",
  },
  {
    id: "payments-gateway",
    severity: "high",
    title: "Payment gateway and failure handling",
    trigger:
      /\b(?:e-?commerce|online\s*order(?:ing)?|checkout|shopping\s*cart|pay(?:ment|ments)?|upi|credit\s*card|debit\s*card|paid\s*registrations?|buy\s*online)\b/i,
    satisfiedBy:
      /\b(?:razorpay|stripe|paytm|phonepe|cash\s*on\s*delivery\s*only|cod\s*only|free\s*event|no\s*online\s*payment)\b/i,
    reason:
      "Accepting online payments implies merchant gateway setup, webhooks, failed-payment recovery, and refund/receipt rules.",
    question:
      "Which payment gateway (such as Razorpay or Stripe) should we integrate, or is Cash on Delivery only enough for version 1?",
  },
  {
    id: "booking-workflow",
    severity: "high",
    title: "Live scheduling and booking rules",
    trigger:
      /\b(?:book(?:ing)?\s*(?:appointments?|slots?|rides?|autos?|cabs?|tables?|tickets?)|appointments?|reservations?)\b/i,
    satisfiedBy:
      /\b(?:contact\s*form\s*only|inquiry\s*form\s*only|whatsapp\s*only|manual\s*confirmation)\b/i,
    reason:
      "Booking workflows usually imply calendar slot availability, conflict prevention, cancellations, and confirmation reminders.",
    question:
      "Do you need real-time calendar slot booking with cancellation rules, or just a simple inquiry form?",
  },
  {
    id: "realtime-tracking",
    severity: "high",
    title: "Live GPS maps and third-party APIs",
    trigger:
      /\b(?:like\s*uber|live\s*tracking|delivery\s*tracking|gps\s*tracking|real[\s-]?time\s*location|rider\s*app|driver\s*app)\b/i,
    satisfiedBy: /\b(?:manual\s*status|no\s*gps)\b/i,
    reason:
      "Live tracking or Uber-style booking implies paid Maps/location APIs, background GPS permissions, and separate driver workflows.",
    question:
      "Do you need live GPS map tracking (which adds recurring Maps API fees) or simple manual status updates?",
  },
  {
    id: "notifications-infra",
    severity: "medium",
    title: "Messaging API or media storage costs",
    trigger:
      /\b(?:whatsapp\s*(?:alert|alerts|notification|notifications|bot|automation)|sms\s*(?:alert|alerts|confirmation)|automated\s*(?:email|emails|confirmation)|upload\s*(?:photos?|videos?|clips?|notices?))\b/i,
    reason:
      "Automated WhatsApp/SMS/email alerts and user media uploads require third-party provider accounts, API billing, or cloud storage.",
    question:
      "Who will provide and pay for the WhatsApp/SMS/email provider or cloud storage account?",
  },
  {
    id: "app-store-publishing",
    severity: "medium",
    title: "App Store and Play Store publishing",
    trigger: /\b(?:mobile\s*app|android\s*app|ios\s*app)\b/i,
    satisfiedBy: /\b(?:play\s*store|app\s*store|apk|testflight|internal\s*distribution)\b/i,
    reason:
      "Releasing a mobile app publicly requires paid Google Play/Apple developer accounts, privacy policy pages, and store review time.",
    question:
      "Do you already have Google Play or Apple Developer accounts, or do you only need an installable test build (APK/TestFlight)?",
  },
  {
    id: "print-production",
    severity: "medium",
    title: "Print specs (CMYK, bleed, and DPI)",
    trigger: /\b(?:print(?:ing|ed)?|standee|hoarding|flyer|brochure(?!\s*(?:web)?sites?|\s*pages?))\b/i,
    satisfiedBy: /\b(?:cmyk|bleed|300\s*dpi)\b/i,
    reason:
      "Physical printing requires print-ready CMYK PDFs, bleed margins, and vendor dimensions to avoid cropped edges or color shifts.",
    question:
      "Will your printer give exact bleed/margin specs (CMYK 300 DPI PDF), and who coordinates with the print shop?",
  },
  {
    id: "data-migration",
    severity: "medium",
    title: "Legacy data cleanup and migration",
    trigger:
      /\b(?:migrate|migration|existing\s*(?:data|users|database|records)|import\s*(?:csv|excel|products)|old\s*(?:site|website|app)\s*data)\b/i,
    reason:
      "Moving existing spreadsheets or old database records into a new system requires cleanup, mapping, and validation.",
    question:
      "In what format is your existing data stored (CSV, Excel, or database), and how many records need importing?",
  },
  {
    id: "multi-language",
    severity: "low",
    title: "Multi-language copy and layout testing",
    trigger:
      /\b(?:multi[\s-]?lingual|multiple\s*languages|hindi\s*(?:and|&)\s*english|bilingual|regional\s*languages?)\b/i,
    satisfiedBy: /\b(?:we\s*will\s*provide\s*translations?|translated\s*copy\s*ready)\b/i,
    reason:
      "Supporting multiple languages increases UI layout adjustments, translation management, and QA effort.",
    question:
      "Will you provide the translated text for every language, and which language is the primary default?",
  },
];

// Mask explicit negations like "no login, no payments, and no database" before matching positive triggers
const NEGATED_CLAUSE_PATTERN =
  /\b(?:no|without|not\s+need(?:ed)?|don'?t\s+need|exclude)\s+(?:[a-z0-9-]+\s*,\s*)*(?:and\s+)?(?:login|sign[\s-]?up|accounts?|payments?|database|tracking|booking|appointments?|notifications?|whatsapp|sms|app\s*store|play\s*store|printing|migrations?)\b/gi;

const maskNegatedClauses = (text: string): string =>
  text.replace(NEGATED_CLAUSE_PATTERN, (match) => " ".repeat(match.length));

const extractQuoteForTrigger = (request: string, maskedRequest: string, trigger: RegExp): string => {
  const sentences = request.split(/(?<=[.!?])\s+|\n+/);
  let cursor = 0;
  for (const rawSentence of sentences) {
    const start = request.indexOf(rawSentence, cursor);
    if (start === -1) continue;
    cursor = start + rawSentence.length;
    const maskedSlice = maskedRequest.slice(start, cursor);
    const trimmed = rawSentence.trim();
    if (trimmed && trigger.test(maskedSlice) && verifyQuote(trimmed, request)) {
      return trimmed;
    }
  }
  const match = maskedRequest.match(trigger);
  if (!match || match.index === undefined) return "";
  const exact = request.slice(match.index, match.index + match[0].length).trim();
  return verifyQuote(exact, request) ? exact : "";
};

export const detectImpliedRisks = (request: string): Omit<RiskFinding, "id">[] => {
  const masked = maskNegatedClauses(request);
  const findings: Omit<RiskFinding, "id">[] = [];

  for (const rule of IMPLIED_REQUIREMENT_RULES) {
    if (!rule.trigger.test(masked)) continue;
    if (rule.satisfiedBy && rule.satisfiedBy.test(masked)) continue;

    const quote = extractQuoteForTrigger(request, masked, rule.trigger);
    if (!quote) continue;

    findings.push({
      kind: "implied",
      severity: rule.severity,
      title: rule.title,
      quote,
      reason: rule.reason,
      question: rule.question,
    });
  }

  return findings;
};
