# Wifaq · وِفاق

**Tatweer · Community track · v2.0.0-preview.5**

[Launch the English demo](https://wifaq-journey.recentmango64.chatgpt.site/#en) · [Launch in Arabic](https://wifaq-journey.recentmango64.chatgpt.site/#ar)

Wifaq helps people preparing for marriage discuss what daily life together could look like. It turns one questionnaire into topics for an adviser to explore with both people. Either person can stop. Use fictional information only.

Open [Wifaq-Journey.html](../../output/Wifaq-Journey.html) in a browser after downloading it. Everything is embedded. The page starts in Arabic and includes an English switch. It runs without a server or internet connection.

## Try each sign-in

Scroll to the last slide or choose **Sign in**. Enter only a first name or nickname and select male or female. The name stays in this tab and is cleared by sign-out. It is not sent to the server. This is a visitor entry for a fictional prototype and does not authenticate an identity.

Open **Demo accounts and adviser** to pick one of three fictional accounts. The design changes as soon as you select a role. Use the simulated UAE PASS button to continue. No password, ID or verification code is requested.

| Account | Design | First screen |
| --- | --- | --- |
| Khalid | Heritage & Trust, with ivory and deep green | Choose a path |
| Maryam | Contemporary & Welcoming, with plum and peach | Choose a path |
| Noura | Premium & Minimal, with bronze and ink | Open an assigned sample case |

Noura’s standalone workspace has two sample submissions to compare. The participant journey also includes a private adviser preview using the current fictional case. Returning to the participant restores their design. To try another sign-in, select the name in the header and **Switch demo account**. Changing accounts or signing out clears this tab’s current journey.

## Presentation shortcuts

After signing in, choose **Demo shortcuts** in the header (**Demo** on phones). Jump to the questionnaire, priorities, matches, conversation approvals, simulated call, adviser workspace, engagement plan, report or final survey. Presentation mode uses a separate sample journey and labels simulated steps. **Return to my journey** restores the previous screen, saved answers and name, including after a reload. An interrupted call resumes paused. Presentation jumps and finishes do not add completion or survey records to the public totals. The original sign-in still counts once per browser.

## Participant walkthrough

1. Sign in as Maryam or Khalid. Choose **I have someone in mind** to enter a fictional first name or **Help me find someone** to see anonymous matches.
2. Answer one questionnaire or use sample answers. **Edit priorities** lets you choose up to three essentials. Tap any question mark for a definition. Review, edit and confirm the answers.
3. Select a match or send a simulated request to the person you named. Choose **Reply as the other person** and accept or decline.
4. After mutual selection, try one optional conversation before engagement. The example requires both participants’ consent and one parent or guardian’s approval per family. You can also choose **Continue without a session**.
5. Open **Private adviser view** for a comparison of submitted answers, optional notes, a sample summary and a recommendation. The participants decide independently whether to meet.
6. After both agree, confirm the family meeting. Record the engagement as the adviser. Choose an exercise using topics from the same questionnaire. A sample report is available if you completed the conversation.
7. Select **Finish demo**. Tap the Wifaq logo to go home and **Resume** to return to your place.

## What works

The question flow, conditional questions, reviews, matching filters, scoring, saves, limits, case transitions, timers and local report download run in your browser. There are 52 bilingual prompts, including 16 additions. One is conditional. Six private prompts, including every health prompt, are excluded from the score. The rest of the additions describe practical preferences within the existing topics. The original 36-question acceptance fixture yields 74.2 and 71.5 in the two directions and 72.8 mutual alignment. The expanded sample yields 76.0. Scores describe preferences and cannot predict whether a marriage will succeed.

The two named example participants and 40 more fictional profiles form the initial pool. If too few qualify, the demo can generate more fictional candidates. Every recommendation still passes the same rules. A named introduction bypasses automated ranking. It does not contact or identify a real person.

## Privacy and boundaries

Use fictional data only. Identity, approval, invitations, audio, AI notes, role changes and professional opinions are simulations. The demo runs without an account. The standalone download works offline. Role separation here is for demonstration. Anyone using the same tab can switch roles. Session storage, when available, keeps the demo through reloads. A reset clears the journey in this tab. Reports you explicitly download remain on your device.

The person receiving an introduction sees an abbreviated profile and shared themes. Private answers, free text, notes and health information stay out of participant profiles and printable reports. The simulated adviser view compares private submissions. The conversation is optional. Booking and calling are unavailable after a skip or a completed call. The engagement plan uses topic titles only.

## Live demo counters

The hosted homepage shows how many browsers signed up for the demo and how many reached the final screen. The first participant sign-in counts as a registration. Opening the adviser workspace does not add a registration. A completion counts after selecting **Finish demo** on the engagement plan. Stopping or withdrawing does not count as completion. The homepage refreshes every 15 seconds while visible and on return.

A random ID and milestone flags stay in browser storage across resets. The website receives only that ID and the milestone for each count. The database stores hashes for duplicate detection. Reloading, repeating a demo or retrying a request with the same ID counts once. Separate devices, cleared storage and shared browsers can affect the totals. The totals measure demo use and cannot verify people, marriages or external testers. The offline file shows local activity only.

## Visitor ratings

After finishing the engagement plan, visitors can optionally rate their liking of Wifaq and its fit in their community from 1 to 10. The homepage publishes the two averages, an equally weighted overall average and the response count. No ratings is shown as a dash rather than zero. Scores are opinions and do not demonstrate marriage outcomes or tester eligibility.

The survey request contains only the anonymous browser ID and two integer scores. The private database stores a hash and those scores, and the public API returns aggregates. Only browsers with a completion can submit. Repeating a request updates the existing response. Separate devices, shared browsers or cleared storage can affect uniqueness. Questionnaire answers, names and gender are excluded from count and survey payloads. The offline build uses local figures. Browser choice and population are not independently verified.

## Page feedback

Use the speech bubble to comment on the current screen. On the website, **Send feedback** saves the note, a fixed screen identifier, the selected language and the time in a private database. The feedback request excludes questionnaire answers, names, case IDs and page contents. Please omit identifying or sensitive information from your note. Sending feedback is optional. Clearing a demo session does not delete a submitted note. The offline file offers copying instead.

There is no public endpoint for reading messages. The site owner can review the `feedback` table in the site's D1 database. The service enforces a length limit, checks the request origin and throttles submissions. Short-lived rate-limit records are stored separately. A message by itself cannot establish whether a tester is outside the team.

## Build and verify

Run these from the project root with Python 3 and Node.js 24. Browser checks use Playwright and installed Chrome. Storage tests use in-memory SQLite databases.

```sh
python3 product/flow/build.py
node --test product/flow/engine.test.cjs
node product/flow/slides.test.cjs
node product/flow/access.test.cjs
node product/flow/full.test.cjs
node product/flow/check.cjs
node product/flow/feedback.test.mjs --browser
node product/flow/counts.test.mjs
node product/flow/live.test.cjs
node product/flow/survey.test.mjs
node product/flow/custom.test.cjs
node product/flow/shortcuts.test.cjs
```

To package the hosted version, run `python3 product/flow/package.py /path/to/sites-checkout` with a dedicated Sites checkout and its own project manifest. It embeds the built HTML in the Worker and includes the schema in `product/flow/drizzle`. The database binding is `DB`. The offline file works independently.

The HTML contains the Wifaq artwork, DM Sans, Readex Pro, Amiri, Cormorant Garamond, Noto Naskh Arabic and Lucide glyphs. Font and icon notices are included in the file and the licenses directory.
