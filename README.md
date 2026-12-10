# BriefReady

**Turning vague project requests into clear briefs.**  
Built by **Team Terrabiome** (Edla Balaji, Mohammad Shifan, Harshith V) for the **TryHackingMe Hackathon (BuildX)**.

---

## What It Is

Freelancers, student builders, and small teams often receive short, vague requests like *"Build a modern website quickly."* Instead of silently guessing missing decisions, **BriefReady** reviews a pasted request and outputs:

- **Reviewed items** labelled `confirmed`, `unclear`, or `missing`
- **Vague terms** flagged with why they hide a decision
- **Prioritised client questions** (`blocking`, `important`, `nice`) in simple, non-technical language
- **Draft brief & deliverables checklist** built from confirmed details only, with unresolved points marked `To be confirmed`

---

## How It Works

The core analysis runs in a single Next.js App Router API endpoint (`POST /api/analyze` in `app/api/analyze/route.ts`) using `@google/genai` with structured JSON output, combined with deterministic TypeScript guardrails:

1. **Quote Verification (No Invented Evidence)**
   - Every item marked `confirmed` or `unclear` must include an exact `quote` from the client's message.
   - Server code normalizes whitespace and smart quotes and checks whether the quote actually appears in the original request.
   - If the quote cannot be verified word-for-word, the item is downgraded to `missing` with `"Could not be verified in the original request."`

2. **Assumption Guard (Key-Decision Checklist)**
   - A fixed checklist covers essential project decisions: **pages/screens**, **required features**, **deadline**, **content owner** (text, images, logo), **definition of done**, and **budget** detection.
   - If the request and AI output do not already cover a key decision, the server injects the missing item and a plain-language client question.
   - Questions are de-duplicated per decision category and sorted so `blocking` questions always appear first.

3. **Vague-Word Rule Layer**
   - Alongside AI-detected vague terms (verified against the original text), a deterministic word list (`modern`, `simple`, `quickly`, `asap`, `soon`, `nice`, `clean`, `professional`, `attractive`, `user-friendly`, `fast`, `cheap`, `better`, `good`) ensures common ambiguity triggers are never missed.

4. **API Safety & Hardening**
   - Request length is enforced between **10** and **4,000** characters.
   - Prompts are wrapped in `<request>...</request>` tags with a system instruction treating input strictly as data.
   - In-memory per-IP rate limiting (~10 requests/minute) and safe error mapping (`429` / `503` / `502`) prevent raw errors or API keys from leaking.
   - Transient Gemini/JSON failures are retried once before returning a friendly error message.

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
   git clone <your-repo-url>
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

> **Security note:** Never commit `.env.local` or put `GEMINI_API_KEY` in client code or Git history.

---

## Deploy on Vercel

1. Push the repository to GitHub.
2. In Vercel, click **Add New → Project** and import the repository.
3. Under **Environment Variables**, add `GEMINI_API_KEY` and `GEMINI_MODEL` (e.g. `gemini-3.5-flash-lite`).
4. Click **Deploy**.
5. Test the live URL in an **Incognito** window to verify `POST /api/analyze` works end-to-end.

---

## Known Limitations

- **Serverless rate limiting is in-memory:** The ~10 req/min IP limiter uses an in-memory `Map`, so counters reset on cold starts and are not shared across multiple serverless instances.
- **Input size & language scope:** Requests are limited to 10–4,000 characters. The regex-based decision patterns and vague-word rules are currently tuned for English project requests (Hinglish/regional-language phrasing is not covered by the rule layer).
- **No persistence or user accounts:** BriefReady does not store requests, briefs, or edit history in a database; refreshing the page clears the current session.
- **Draft output only:** Generated briefs, labels, and questions are drafts and still require human review before sending to a client.
