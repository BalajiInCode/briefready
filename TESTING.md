BriefReady — Testing Report

• Tested by: Mohammad Shifan
• Date: 13/12/2026
• Live app tested: https://briefready-kohl-ten.vercel.app
• Devices & browsers: Laptop & Mobile (Chrome)

1. Sample Test Results (15 Requests)

Sample 1

* Matches answer key: Almost
* What worked: It got all 5 right facts (clothing website, 4 pages, photos/text ready, WhatsApp button, and 3 weeks), saw that "around Rs 10,000" is not exact, and asked if Rs 10,000 is the max budget.
* What was missing or wrong: It forgot to ask if they already own a domain and hosting, how many products they have, and if customers need online payments or only WhatsApp orders.

Sample 2

* Matches answer key: Almost
* What worked: It found the right facts, saw that "soon" is not a real date, and noticed that budget and pages were missing.
* What was missing or wrong: It forgot to ask what kind of booking they want, forgot to ask who will write the text, and asked 2 different questions.

Sample 3 

* Matches answer key: Almost
* What worked: It got the payment types right, saw that "simple" and "jaldi" are not clear, and noticed that budget and pages were missing.
* What was missing or wrong: It made a mistake by saying the candle website was missing when it was right there, and it forgot to ask about the budget and how many candles they sell.

Sample 4

* Matches answer key: Almost
* What worked: It got all the right facts (portfolio, mobile-friendly, has some pictures), saw that "clean", "creative", and "some pictures" are not clear, and noticed that deadline, budget, and done rules were missing.
* What was missing or wrong: It missed asking who will write the text, and it asked the deadline question twice instead of asking for example websites and how many photos they have.

Sample 5

* Matches answer key: Almost
* What worked: It saw that "modern" and "ASAP" are not clear, caught all the missing things (pages, content, features, budget, and done rules), and asked great questions about pages, dates, content, and features.
* What was missing or wrong: It missed confirming that they want a business website, and it forgot to ask what kind of business they have and what their budget is.

Sample 6

* Matches answer key: Almost
* What worked: It got all 5 right facts (Android food app, user features, admin panel, Rs 50,000, 2 months), saw that "simple" and "basic admin panel" are not clear, and asked who will give the menu data and put the app on the Play Store.
* What was missing or wrong: It forgot to ask about delivery riders, and even though it saw that payment type was unclear, it forgot to ask if people pay online or with cash, or what buttons the admin panel needs.

Sample 7 (Hinglish)

* Matches answer key: Almost
* What worked: It got all 3 right facts (gym mobile app, member attendance and workout plans, trainer updates), saw that "flexible" budget and "fast" work are not clear, and asked good questions about the deadline and max budget.
* What was missing or wrong: It forgot to ask if the app is for Android, iPhone, or both, how members log in, and how attendance is tracked (manual or QR scan).

Sample 8

* Matches answer key: Almost
* What worked: It got the right fact (local auto booking app), saw that "user-friendly" and "like Uber" are not clear, and asked good questions about the launch date and budget.
* What was missing or wrong: It forgot to ask if they need a separate app for drivers, how ride prices are calculated, if it is for Android or iPhone, and if riders pay with cash or online.

Sample 9

* Matches answer key: Almost
* What worked: It got the right facts (logo, poster, Instagram, and printing), saw that "stylish" and "eye-catching" are not clear, and asked good questions about budget, deadline, and colors/examples.
* What was missing or wrong: It asked website questions about "pages/screens" and "features" by mistake, and forgot to ask for the cafe's name/text, poster size, and file types needed.

Sample 10 (Hinglish)

* Matches answer key: Almost
* What worked: It got the right facts (poster, Instagram post, coaching admission), saw that "attractive" and "jaldi" are not clear, and asked good questions about the deadline and colors/logos.
* What was missing or wrong: It asked website questions about "pages/screens" and "features" by mistake, and forgot to ask for the coaching name, course details, poster size, and budget.

Sample 11

* Matches answer key: Almost
* What worked: It got the right facts (edit launch videos for social media), saw that "engaging", "professional", and "next week" are not clear, and asked good questions about which social media sites and exact day they need it.
* What was missing or wrong: It asked website questions about "pages/screens" and "features" by mistake, and forgot to ask how long the video should be, if they have a logo/music, and what their budget is.

Sample 12 (Hinglish)

* Matches answer key: Almost
* What worked: It got the right facts (Instagram Reels editing and daily posting), saw that "trendy style" is not clear, and asked good questions about budget, start date, and example styles.
* What was missing or wrong: It asked website questions about "pages/screens" and "features" by mistake, and forgot to ask if they will send raw videos, how many reels per month, and how long each reel should be.

Sample 13

* Matches answer key: Almost
* What worked: It got all the right facts (view events, sign up with name/email/college, get confirmation message, and admin dashboard), saw that "next month" is not an exact date, and asked for the real deadline.
* What was missing or wrong: It forgot to ask if the confirmation message goes by email or WhatsApp, if registrations are free or paid, how many events there are, and what their budget is.

Sample 14

* Matches answer key: Almost
* What worked: It confirmed sharing notices, saw that "simple portal" and "easy for coordinators to update" are not clear, and asked good questions about pages and the deadline.
* What was missing or wrong: It made a mistake by saying "share event photos" was missing when it was right there, and it forgot to ask who can see the portal (everyone or only club members), how coordinators update it, and what their budget is.

Sample 15 (Hinglish)

* Matches answer key: Almost
* What worked: It got the right facts (website for college fest and registration form), saw that "smooth experience" is not clear, and asked good questions about pages and the deadline.
* What was missing or wrong: It forgot to ask what details students need to fill in the form, if the fest is free or paid, how many students will sign up, and what their budget is.


2. Mobile & Edge-Case Check

• Phone model & browser:Redmi A3x , Chrome
• Fits mobile screen without horizontal scroll: No
• Paste, analyze, edit, and copy buttons work:Yes all buttons work properly.
• Empty or short input (< 10 chars) error check:yes
• UI or layout issues found:None


3. Final Summary

* Matched fully (Yes): 0
* Matched partly (Partly): 15 (Samples 1–15)
* Did not match (No): 0
* Bugs spotted (with sample number):
  * Sample 3 & Sample 14: Marked things as "Missing" even though the client clearly wrote them in the request (candle website in Sample 3, event photos in Sample 14).
  * Samples 9, 10, 11, & 12: Asked website/app questions ("pages or screens" and "features") for graphic design and video editing requests.
  * Sample 4: Asked the deadline question twice.
  * Sample 6: Marked payment type as "Unclear" in Review, but forgot to add a question for it in Questions.
* Ideas to improve the app:
  * Detect the project type first so it stops asking about "pages or screens" for logos, posters, and videos.
  * Double-check the client's message before marking an item as "Missing" so stated facts aren't missed.
  * Remove duplicate questions (like asking the deadline twice).
  * Always ask about the budget whenever the client forgets to mention one.

---

## 4. Re-Test After Bug Fixes (13/12/2026)

* **Fixes deployed:**
  * `app/page.tsx`: Added `min-w-0`, `break-words`, `overflow-x-auto` on the tab bar, full-width mobile sample `<select>`, and `overflow-x-clip` outer wrapper to eliminate horizontal overflow on small phones.
  * `app/api/analyze/route.ts`: Added `software` vs `creative` detection (`CREATIVE_DECISIONS`: formats/sizes, revisions, brand assets/content, deadline, budget, done), filtered false `Missing` items already present in the text, prevented duplicate deadline questions across multi-decision overlaps, and ensured every `unclear` item receives a client question.

* **Live Mobile Re-Test (`https://briefready-kohl-ten.vercel.app`, Chrome on phone, Sample 7):**
  * **Fits mobile screen without horizontal scroll:** Yes — header, sample selector, request textarea, vague-word highlights, Review (7), Brief & Checklist, and Questions (4) all fit cleanly with zero sideways page scroll (verified via phone screenshots).
  * **Clipboard copy on mobile:** Yes — `Copy Questions for Client` copied the formatted client message directly to the phone clipboard.
  * **Minor mobile UX note:** Single-line `<input type="text">` fields in Review/Questions truncate long sentences visually inside the input box on narrow screens (still editable and copyable).

* **Samples 9–12 Re-Test (local `next start` production build against `POST /api/analyze`):**
  * **Sample 9 (Cafe logo & poster):** Fixed — zero `"pages or screens"` or `"required features"` items/questions. Output covered `formats`, `content` (unclear), `revisions`, `deadline`, `budget`, `done`, and asked all 5 corresponding questions. *Honest note:* because `"Instagram and printing"` was marked `confirmed` for `formats`, it did not ask separately for exact print dimensions (A3/A4).
  * **Sample 10 (Coaching poster & IG post, Hinglish):** Fixed — zero website/app questions; covered `formats`, `revisions`, `budget`, `done`, `deadline`, and `style` with 6 relevant questions. *Honest note:* because `"Coaching classes admission"` was marked `confirmed` for `content`, it asked about brand colors/logos rather than institute name/contact text.
  * **Sample 11 (Product launch video edit):** Fixed — zero website/app questions; covered `formats`/aspect ratios, `revisions`, `content`, `style`, `deadline`, `budget`, `done` with 6 relevant questions.
  * **Sample 12 (Instagram Reels editing, Hinglish):** Fixed — zero website/app questions; covered video formats/resolutions, start date, `budget`, `style` references, `revisions`, `done` with 6 relevant questions.

* **Other Fixed-Bug Spot Checks (local `next start` before final single-line deadline safety pass):**
  * **Sample 3 (Hinglish candle website):** No longer marks `"candle website"` as `Missing`. *Honest limitation:* when Gemini paraphrases a Hinglish phrase instead of quoting verbatim, strict quote verification drops the paraphrase rather than inventing evidence, so `"candle website"` may be omitted from `Confirmed` on some runs.
  * **Sample 4 (Photography portfolio):** Deadline question is now asked once (duplicate deadline fixed).
  * **Sample 14 (College club portal):** `"share notices and event photos"` is `Confirmed` and no longer marked `Missing`.
