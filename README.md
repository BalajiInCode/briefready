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

## What's new in Round 3: how to try each improvement

### 1. Client reply update

After a client replies to your follow-up questions, you do not have to re-analyze everything from scratch. BriefReady compares the client's reply against your current review items, verifies every new quote word-for-word against the reply, and highlights contradictions or new scope. Changed and newly added items appear in a clear **What changed** panel and get a small badge inside the **Review** tab.

**Try it on https://briefready-kohl-ten.vercel.app:**
1. Pick a sample (for example, *9. Cafe logo & poster*) or paste a request and click **Analyze**.
2. In the **Client reply** box below the request card, paste a reply such as `Budget is Rs 25,000, deadline is 25 May, PNG + PDF formats, and add WhatsApp order alerts.`
3. Click **Update brief** (or press `Ctrl+Enter`) and check the **What changed** summary above the tabs plus the updated items in **Review**.

### 2. Risks tab

Client requests often hide costly technical work (such as login systems, payment gateways, or print bleed specs) or contain conflicting requirements. Whenever you analyze or update a request, BriefReady scans for contradictions and implied needs in the background without blocking your main brief. Each finding shows a severity label (`High`, `Medium`, or `Low`), its kind (`Conflict` or `Implied need`), a verified quote, the reason it matters, and a ready-to-copy client question.

**Try it on https://briefready-kohl-ten.vercel.app:**
1. Paste a request with hidden complexity (for example, *"Build an e-commerce store with member login, online checkout, and WhatsApp order alerts"*) and click **Analyze**.
2. Click the **Risks** tab (the 5th tab, showing a live finding count badge).
3. Review the severity and kind badges, read the quoted trigger and reason, and click **Copy question** on any card you want to clarify.

### 3. Export, print and client link

Once your brief and questions are ready, you can take them straight out of BriefReady without setting up an account. You can download a structured `.md` file, print or save a clean PDF layout, or generate a shareable `/client#<data>` link that stores the questions right inside the URL fragment. Your client can open the link with no login, type answers under each question, and copy a formatted plain-text reply back to you.

**Try it on https://briefready-kohl-ten.vercel.app:**
1. Analyze a request and open the **Export & share** bar above the tabs.
2. Click **Download Markdown** to save a `.md` brief, or click **Print / Save as PDF** to preview the print-formatted layout.
3. Click **Create client link**, copy and open the `/client#...` link in a new tab, fill in a couple of answers, and click **Copy my reply**.

---

## Architecture

BriefReady runs with zero database — all state lives in the browser (`sessionStorage`) and shareable client links (`/client#<data>`), while three Next.js App Router API routes share deterministic validation, quote verification, and Gemini helpers under `lib/`:

```text
+-------------------------------------------------------------------+
| Browser (Next.js Client Components, no database)                  |
|  - app/page.tsx: Analyze, Client reply update, Export, Risks tab  |
|  - sessionStorage: preserves request, review, reply, and risks    |
|  - app/client/page.tsx: decodes /client#<data> locally in browser |
+-------------------------------------------------------------------+
          |                    |                    |
          v                    v                    v
   POST /api/analyze    POST /api/update     POST /api/risks
          \                    |                    /
           +-------------------+-------------------+
                               |
                               v
+-------------------------------------------------------------------+
| Shared Server Helpers (lib/)                                      |
|  - lib/rate-limit.ts   (20 req/min per-IP limiter)                |
|  - lib/validation.ts   (JSON, length, control-char & item checks) |
|  - lib/gemini.ts       (25s AbortController timeout + 1 retry)    |
|  - lib/guardrails.ts   (quote verification, vague words, fallback)|
|  - lib/implied.ts      (deterministic implied-need rules)         |
|  - lib/types.ts        (shared TypeScript contracts)              |
+-------------------------------------------------------------------+
                               |
                               v
                 Gemini API (@google/genai)
```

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
   - In-memory per-IP rate limiting (20 requests/minute) and safe error mapping (`400` / `429` / `502` / `504`) prevent raw errors or API keys from leaking.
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

2. **Copy `.env.example` to `.env.local` in the project root** (`.env.local` is gitignored via `.env*`):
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

## Roadmap

- **Now (done):** Request analyzer (`/api/analyze`), quote-verified client reply updates (`/api/update`), non-blocking conflict and implied-need risk scanner (`/api/risks`), Markdown & Print/PDF export, no-login `/client#<data>` reply links, and `sessionStorage` tab persistence.
- **Next:** Expanded Hinglish rules and regional terminology coverage, saved briefs with user accounts, and team sharing workspaces.
- **Later:** Integrations with WhatsApp and email, reusable brief templates by project type, and a brief quality/readiness evaluation score.

---

## Known Limitations

- **Serverless rate limiting is in-memory:** The 20 req/min per-IP limiter (`lib/rate-limit.ts`) uses an in-memory `Map`, so counters reset on serverless cold starts and are not shared across multiple Vercel instances.
- **Session persistence is tab-scoped (no database or accounts):** The current session (request, review, reply, and risks) is saved in `sessionStorage` so a page refresh keeps your work, but closing the browser tab clears it and briefs are not synced across devices.
- **Client link size:** `/client#<data>` links encode all questions inside the URL hash with no backend storage; very long question sets (over ~6,000 characters) may be truncated by some messaging apps.
- **Input bounds & rule-layer coverage:** Requests are capped at 10–4,000 characters, replies at 5–4,000 characters, and item lists at 40 items. While Gemini handles Hinglish well, deterministic vague-word and implied-need rules cover a curated set of common English and Hinglish terms.
- **Draft output only:** Generated briefs, risk findings, and client questions are starting drafts and still require human review before sending to a client.
