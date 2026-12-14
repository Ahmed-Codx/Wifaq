# Wifaq · وِفاق

**Tatweer · Community track · v2.0.0-preview.2**

[Launch the English demo](https://wifaq-journey.recentmango64.chatgpt.site/#en) · [Launch in Arabic](https://wifaq-journey.recentmango64.chatgpt.site/#ar)

Wifaq helps people preparing for marriage discuss what daily life together could look like. It turns one questionnaire into topics for an adviser to explore with both people. Either person can stop. Use fictional information only.

Open [Wifaq-Journey.html](../../output/Wifaq-Journey.html) in a browser after downloading it. Everything is embedded. The page starts in Arabic and includes an English switch. It runs without a server or internet connection.

## Walkthrough

1. Choose **I have someone in mind** and enter a fictional first name, or **Help me find someone** to see anonymous introductions.
2. Select an example UAE PASS identity. Answer the questions or choose **Try with sample answers**. Review and edit any section before confirming. Use the priorities screen to set up to three essential topics.
3. The first path sends a simulated request directly. The second ranks eligible fictional profiles and lets you choose one. Use **Respond as the other person** to accept or decline.
4. Try both private sessions. Switch to the adviser to compare submitted answers, try a sample summary and make an advisory recommendation. Make each decision separately. Repeat for the joint conversation.
5. When both sides agree, confirm the families met and record the engagement as the adviser. The same case opens the existing Wifaq participant screens, with the questionnaire already complete. Try a booking, a guided call and the advisory report.
6. Use **Demo** to clear the session and try the other path.

## What works

The question flow, conditional questions, reviews, matching filters, scoring, saves, limits, case transitions, timers and local report download run in your browser. There are 52 bilingual prompts, including 16 additions. One is conditional. Six private prompts, including every health prompt, are excluded from the score. The rest of the additions describe practical preferences within the existing topics. The original 36-question acceptance fixture yields 74.2 and 71.5 in the two directions and 72.8 mutual alignment. The expanded sample yields 76.0. Scores describe preferences and cannot predict whether a marriage will succeed.

The two named example participants and 40 more fictional profiles form the initial pool. If too few qualify, the demo can generate more fictional candidates. Every recommendation still passes the same rules. A named introduction bypasses automated ranking. It does not contact or identify a real person.

## Privacy and boundaries

Use fictional data only. Identity, approval, invitations, audio, AI notes, role changes and professional opinions are simulations. No account is created and no network request is needed. Role separation here is for demonstration. Anyone using the same tab can switch roles. Session storage, when available, keeps the demo through reloads. A reset clears the session. Reports you explicitly download remain on your device.

The person receiving an introduction sees an abbreviated profile and shared themes. Private answers, free text, notes and health information stay out of participant profiles and printable reports. The simulated adviser view compares private submissions. After engagement, this build reuses Wifaq’s booking, call, private support, learning and report screens.

## Page feedback

Use the speech bubble to comment on the current screen. On the website, **Send feedback** saves the note, a fixed screen identifier, the selected language and the time in a private database. The feedback request excludes questionnaire answers, names, case IDs and page contents. Please omit identifying or sensitive information from your note. Sending feedback is optional. Clearing a demo session does not delete a submitted note. The offline file offers copying instead.

There is no public endpoint for reading messages. The site owner can review the `feedback` table in the site's D1 database. The service enforces a length limit, checks the request origin and throttles submissions. Short-lived rate-limit records are stored separately. A message by itself cannot establish whether a tester is outside the team.

## Build and verify

Run these from the project root with Python 3 and Node.js 24. Browser checks use Playwright and installed Chrome. The feedback tests use an in-memory SQLite database.

```sh
python3 product/flow/build.py
node --test product/flow/engine.test.cjs
node product/flow/full.test.cjs
node product/flow/check.cjs
node product/flow/feedback.test.mjs --browser
```

To package the hosted version, run `python3 product/flow/package.py /path/to/sites-checkout` with a dedicated Sites checkout and its own project manifest. It embeds the built HTML in the Worker and includes the schema in `product/flow/drizzle`. The database binding is `DB`. The offline file works independently.

The HTML contains the Wifaq artwork, DM Sans, Readex Pro and Lucide glyphs. Font and icon notices are included in the file and the licenses directory.
