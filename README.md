# BriefReady

**Turning vague project requests into clear briefs.**  
Built by **Team Terrabiome** (Edla Balaji, Mohammad Shifan, Harshith V) for the **TryHackingMe Hackathon (BuildX)**.

- **Live Demo:** https://briefready-kohl-ten.vercel.app
- **Repository:** https://github.com/BalajiInCode/briefready

---

## What It Is

Freelancers, student builders, and small teams often receive short, vague requests like *"Make a modern website for my business ASAP."* Instead of silently guessing missing decisions, **BriefReady** reviews a pasted request and outputs:

- **Reviewed items** labelled `confirmed`, `unclear`, or `missing` with quoted evidence
- **Vague terms** highlighted directly in the original wording with why each word hides a decision
- **Editable draft brief & deliverables checklist** built from confirmed details only, with unresolved items marked `To be confirmed`
- **Prioritised client questions** (`blocking`, `important`, `nice`) ready to copy and send in plain, non-technical language

---

## How It Works

The frontend ([app/page.tsx](app/page.tsx)) sends the client request to a single Next.js App Router API route (`POST /api/analyze` in [app/api/analyze/route.ts](app/api/analyze/route.ts)), which combines `@google/genai` structured JSON output with deterministic TypeScript guardrails:

1. **Quote Verification (No Invented Evidence)**
   - Every item marked `confirmed` or `unclear` must include an exact `quote` from the client's message.
   - Server code normalizes whitespace and smart quotes and checks whether the quote appears word-for-word in the original request.
   - If the quote cannot be verified, the item is downgraded to `missing` with `"Could not be verified in the original request."`

2. **Assumption Guard (Key-Decision Checklist)**
   - A fixed checklist tracks core decisions: **pages/screens**, **required features**, **deadline**, **content owner** (text, images, logo), **definition of done**, and **budget** detection.
   - Whenever a key decision is not `confirmed` (including `unclear` or `missing` decisions), the server ensures a clear item title and a plain-language client question are included.
   - Questions are de-duplicated per decision category and sorted so `blocking` questions appear first.

3. **Vague-Word Rule Layer**
   - Alongside AI-detected vague terms (verified against the original request), a deterministic word list (`modern`, `simple`, `quickly`, `jaldi`, `asap`, `soon`, `flexible`, `nice`, `clean`, `professional`, `attractive`, `user-friendly`, `fast`, `cheap`, `better`, `good`) ensures common ambiguity triggers are flagged and highlighted in place.

4. **Editable Output & Live Sync**
   - Builders can edit any item's text or relabel it (`Confirmed` / `Unclear` / `Missing`) in the **Review** tab; the **Brief & Checklist** tab updates automatically.
   - Users can edit the summary and toggle or edit questions before copying the brief, checklist, or client message in one click.

5. **API Safety & Hardening**
   - Input length is enforced between **10** and **4,000** characters.
   - Requests are wrapped in `<request>...</request>` tags with a system instruction treating user input strictly as data.
   - In-memory per-IP rate limiting (~10 requests/minute) and safe error mapping (`429` / `503` / `502`) prevent raw errors or API keys from leaking.
   - Transient Gemini/JSON failures are retried once before returning a friendly error message.

---

## Updating a Brief from a Client Reply (`POST /api/update`)

`POST /api/update` ([app/api/update/route.ts](app/api/update/route.ts)) takes the original client request, the current reviewed `items`, and a follow-up `reply` from the client. It verifies every claimed update quote word-for-word against the `reply` (discarding any unverified quote), marks contradictory replies as `unclear`, recomputes open questions, vague terms, the brief, and the checklist, and returns the updated `AnalysisResult` plus a `changes` log.

### Example Request

```json
{
  "request": "Make a modern website for my bakery ASAP with online ordering.",
  "items": [
    {
      "id": "i1",
      "category": "deliverable",
      "label": "confirmed",
      "text": "Bakery website with online ordering",
      "quote": "website for my bakery",
      "reason": "Core deliverable is clearly stated."
    },
    {
      "id": "k3",
      "category": "deadline",
      "label": "missing",
      "text": "Deadline",
      "quote": "",
      "reason": "Not mentioned in the request."
    },
    {
      "id": "k5",
      "category": "budget",
      "label": "missing",
      "text": "Project budget",
      "quote": "",
      "reason": "Not mentioned in the request."
    }
  ],
  "reply": "We need it live by 25 May, budget is around Rs 25,000, and please add WhatsApp order alerts."
}
```

### Example Response

```json
{
  "result": {
    "items": [
      {
        "id": "i1",
        "category": "deliverable",
        "label": "confirmed",
        "text": "Bakery website with online ordering",
        "quote": "website for my bakery",
        "reason": "Core deliverable is clearly stated."
      },
      {
        "id": "k3",
        "category": "deadline",
        "label": "confirmed",
        "text": "Launch deadline: 25 May",
        "quote": "live by 25 May",
        "reason": "Exact deadline confirmed in the client reply."
      },
      {
        "id": "k5",
        "category": "budget",
        "label": "confirmed",
        "text": "Budget around Rs 25,000",
        "quote": "budget is around Rs 25,000",
        "reason": "Budget range provided in the client reply."
      },
      {
        "id": "u1",
        "category": "feature",
        "label": "confirmed",
        "text": "WhatsApp order alerts",
        "quote": "add WhatsApp order alerts",
        "reason": "New requirement confirmed in the client reply."
      }
    ],
    "vagueTerms": [],
    "questions": [
      {
        "question": "How many pages or screens do you need, and which ones?",
        "priority": "blocking",
        "relatesTo": "k1"
      }
    ],
    "brief": {
      "summary": "Build a bakery website with online ordering and WhatsApp order alerts by 25 May within an estimated budget of Rs 25,000.",
      "confirmed": [
        "Bakery website with online ordering",
        "Launch deadline: 25 May",
        "Budget around Rs 25,000",
        "WhatsApp order alerts"
      ],
      "toBeConfirmed": [
        "Pages or screens needed",
        "Who provides text, images and logo",
        "Definition of done"
      ]
    },
    "checklist": [
      { "text": "Bakery website with online ordering", "status": "confirmed" },
      { "text": "Launch deadline: 25 May", "status": "confirmed" },
      { "text": "Budget around Rs 25,000", "status": "confirmed" },
      { "text": "WhatsApp order alerts", "status": "confirmed" },
      { "text": "Pages or screens needed: to be confirmed", "status": "to_confirm" }
    ]
  },
  "changes": [
    {
      "itemId": "k3",
      "text": "Launch deadline: 25 May",
      "from": "missing",
      "to": "confirmed",
      "replyQuote": "live by 25 May",
      "note": "Client confirmed the exact launch date."
    },
    {
      "itemId": "k5",
      "text": "Budget around Rs 25,000",
      "from": "missing",
      "to": "confirmed",
      "replyQuote": "budget is around Rs 25,000",
      "note": "Client provided the project budget."
    },
    {
      "itemId": "u1",
      "text": "WhatsApp order alerts",
      "from": "new",
      "to": "confirmed",
      "replyQuote": "add WhatsApp order alerts",
      "note": "New feature requested in the reply."
    }
  ]
}
```

---

## Sample Dataset & QA Answer Keys

The repo includes 15 synthetic client requests (covering websites, mobile apps, logo/poster design, video editing, and college/fest projects, including Hinglish requests) synced across:

- [sample_client_requests.md](sample_client_requests.md) — 15 sample client requests
- [answer-keys.md](answer-keys.md) — expected Confirmed / Unclear / Missing breakdown and questions
- [mock/samples.ts](mock/samples.ts) — powers the **Sample request** dropdown in the UI (plus **Preview Mock Sample** using [mock/sample.ts](mock/sample.ts) for offline UI inspection)

---

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS v4
- **AI SDK:** `@google/genai` (server-side only)
- **Hosting:** Vercel

---

## Local Setup

1. **Clone and install dependencies:**
   ```bash
   git clone https://github.com/BalajiInCode/briefready.git
   cd briefready
   npm install
   ```

2. **Create `.env.local` in the project root** (already gitignored via `.env*`):
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Verify lint and production build:**
   ```bash
   npm run lint
   npm run build
   ```

---

## Environment Variables

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes | — | Server-side API key for `@google/genai` |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model ID used by `POST /api/analyze` |

> **Security note:** Never commit `.env.local` or expose `GEMINI_API_KEY` in client code or Git history.

---

## Deploy on Vercel

1. Push the repository to GitHub (`main` branch).
2. In Vercel, click **Add New → Project** and import `BalajiInCode/briefready`.
3. Under **Environment Variables**, add `GEMINI_API_KEY` and `GEMINI_MODEL` (e.g. `gemini-3.5-flash-lite`).
4. Click **Deploy**.
5. Verify the live URL (`https://briefready-kohl-ten.vercel.app`) in an **Incognito** window.

---

## Testing

PowerShell regression scripts live in `scripts/`:

- [scripts/test_update.ps1](scripts/test_update.ps1) — runs 8 end-to-end checks against `POST /api/update` (partial reply, Hinglish reply with new feature addition, off-topic chatter ignored, empty reply 400, prompt injection resistance, double submit, invalid request bodies, and mixed requirement + off-topic reply).
- [scripts/test_risks.ps1](scripts/test_risks.ps1) — runs 8 end-to-end checks against `POST /api/risks` (3 implied-requirement cases, 3 conflict cases, a clean request expecting zero findings, and a prompt-injection case).
- [scripts/test_15_samples.ps1](scripts/test_15_samples.ps1) — runs all 15 sample client requests against `POST /api/analyze` and verifies quote grounding, vague-term rules, creative/software category separation, and key-decision fallbacks.

### How to run the tests

1. Start the local server with `.env.local` configured (`npm run dev`).
2. Run the `/api/update` test suite:
   ```powershell
   pwsh -NoProfile -File scripts/test_update.ps1
   ```
3. Run the `/api/risks` test suite:
   ```powershell
   pwsh -NoProfile -File scripts/test_risks.ps1
   ```
4. Run the 15-sample regression check (split into two batches or wait 60s between runs to stay within the 20 req/min per-IP rate limit):
   ```powershell
   pwsh -NoProfile -File scripts/test_15_samples.ps1 -StartIdx 1 -EndIdx 7
   pwsh -NoProfile -File scripts/test_15_samples.ps1 -StartIdx 8 -EndIdx 15
   ```
5. Verify lint and production build:
   ```powershell
   npm run lint
   npm run build
   ```

---

## Known Limitations

- **Serverless rate limiting is in-memory:** The ~10 req/min IP limiter uses an in-memory `Map`, so counters reset on cold starts and are not shared across multiple serverless instances.
- **Input size & rule-layer scope:** Requests are limited to 10–4,000 characters. While Gemini understands Hinglish requests, most deterministic vague-word rules and the fixed key-decision checklist (such as `"Pages or screens needed"`) are tuned primarily for English website/software briefs.
- **No persistence or user accounts:** BriefReady does not store requests, briefs, or edit history in a database; refreshing the page clears the current session.
- **Draft output only:** Generated briefs, labels, and questions are drafts and still require human review before sending to a client.
