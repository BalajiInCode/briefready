export type Label = "confirmed" | "unclear" | "missing";
export type Priority = "blocking" | "important" | "nice";

export interface ReviewItem {
  id: string;
  category: string; // deliverable, feature, style, deadline, content, budget, other
  label: Label;
  text: string;
  quote: string; // exact words from the request; empty for missing items
  reason: string;
}
export interface VagueTerm { term: string; reason: string; }
export interface ClientQuestion { question: string; priority: Priority; relatesTo?: string; }
export interface Brief { summary: string; confirmed: string[]; toBeConfirmed: string[]; }
export interface ChecklistItem { text: string; status: "confirmed" | "to_confirm"; }

export interface AnalysisResult {
  items: ReviewItem[];
  vagueTerms: VagueTerm[];
  questions: ClientQuestion[];
  brief: Brief;
  checklist: ChecklistItem[];
}