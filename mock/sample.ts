import { AnalysisResult } from "@/lib/types";

export const sampleRequest =
  "Build a modern website for my candle shop. I want to show my products and take orders. Need it quickly.";

export const sampleResult: AnalysisResult = {
  items: [
    { id: "i1", category: "deliverable", label: "confirmed", text: "Website for a candle shop", quote: "Build a modern website for my candle shop", reason: "Client clearly asked for a website." },
    { id: "i2", category: "feature", label: "confirmed", text: "Show products", quote: "show my products", reason: "Stated directly." },
    { id: "i3", category: "feature", label: "confirmed", text: "Take orders", quote: "take orders", reason: "Stated directly." },
    { id: "i4", category: "style", label: "unclear", text: "Modern look", quote: "modern", reason: "No example, colours or reference site given." },
    { id: "i5", category: "deadline", label: "unclear", text: "Quick delivery", quote: "quickly", reason: "No date given." },
    { id: "i6", category: "pages", label: "missing", text: "Number and type of pages", quote: "", reason: "Not mentioned." },
    { id: "i7", category: "content", label: "missing", text: "Who provides product photos and text", quote: "", reason: "Not mentioned." },
    { id: "i8", category: "payment", label: "missing", text: "How customers will pay", quote: "", reason: "Taking orders does not say how payment works." }
  ],
  vagueTerms: [
    { term: "modern", reason: "Means different things to different people." },
    { term: "quickly", reason: "Needs a date." }
  ],
  questions: [
    { question: "What is your deadline (exact date)?", priority: "blocking", relatesTo: "i5" },
    { question: "How many pages do you need and which ones?", priority: "blocking", relatesTo: "i6" },
    { question: "How will customers pay for orders?", priority: "blocking", relatesTo: "i8" },
    { question: "Can you share 2 websites you like so we understand 'modern'?", priority: "important", relatesTo: "i4" },
    { question: "Who will provide product photos and descriptions?", priority: "important", relatesTo: "i7" }
  ],
  brief: {
    summary: "A website for a candle shop to show products and take orders.",
    confirmed: ["Website for a candle shop", "Show products", "Take orders"],
    toBeConfirmed: ["Style ('modern')", "Deadline ('quickly')", "Pages", "Content owner", "Payment method"]
  },
  checklist: [
    { text: "Website for a candle shop", status: "confirmed" },
    { text: "Product display", status: "confirmed" },
    { text: "Order taking", status: "confirmed" },
    { text: "Pages: to be confirmed", status: "to_confirm" },
    { text: "Deadline: to be confirmed", status: "to_confirm" }
  ]
};