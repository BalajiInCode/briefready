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

## Known Limitations

- **Serverless rate limiting is in-memory:** The ~10 req/min IP limiter uses an in-memory `Map`, so counters reset on cold starts and are not shared across multiple serverless instances.
- **Input size & rule-layer scope:** Requests are limited to 10–4,000 characters. While Gemini understands Hinglish requests, most deterministic vague-word rules and the fixed key-decision checklist (such as `"Pages or screens needed"`) are tuned primarily for English website/software briefs.
- **No persistence or user accounts:** BriefReady does not store requests, briefs, or edit history in a database; refreshing the page clears the current session.
- **Draft output only:** Generated briefs, labels, and questions are drafts and still require human review before sending to a client.
