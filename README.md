# Wifaq · وِفاق

**Tatweer · Community track · v2.0.0-preview.8**

[Launch the English demo](https://wifaq-journey.recentmango64.chatgpt.site/#en) · [Launch in Arabic](https://wifaq-journey.recentmango64.chatgpt.site/#ar)

Wifaq helps people preparing for marriage discuss what daily life together could look like. It turns one questionnaire into topics for an adviser to explore with both people. Either person can stop. The public walkthrough uses fictional information. A separate invite-only private trial is available for consenting adults. See [Private pilot](product/flow/PRIVATE-PILOT.md) for access and limits.

Open [Wifaq-Journey.html](output/Wifaq-Journey.html) in a browser after downloading it. Everything is embedded. The page starts in Arabic and includes an English switch. It runs without a server or internet connection.

## Private trial for two couples

[Adviser sign-in](https://wifaq-journey.recentmango64.chatgpt.site/adviser) · [Participant return-code sign-in](https://wifaq-journey.recentmango64.chatgpt.site/private)

The owner signs in with ChatGPT and creates one case per couple. Each case supplies two single-use invitations. Participants enter a first name or nickname and gender, consent to the trial, and receive a secret return code. No email, phone number or national identity is collected from participants. This code is a credential and must stay private.

Under **Adviser access**, the owner can invite another ChatGPT account, share the sign-in link manually and assign couples once the invitation is accepted. Each card shows the current stage. After both participants submit, only their assigned adviser sees the current chemistry percentage on the card. The bell lists updates for the signed-in adviser's assignments, with optional browser alerts while the page is open. Only the assigned adviser can open a case. Transferring a case or revoking its adviser ends any live call and resets session approvals. The owner can see the activity log. See the [private trial guide](product/flow/PRIVATE-PILOT.md).

The questionnaire and answer review use the participant's selected gender in both languages. Private questionnaires are stored server-side. Partners cannot fetch one another’s answers. The adviser sees submitted answers only. Both submissions, both participants’ consent and both self-reported parent approvals are required before a shared session starts. The adviser can compare responses, set a live topic, join optional browser audio, issue a shared report and collect two survey ratings. A participant can stop a session. This is independent of the public demo and its sample role switching.

After both submissions, the assigned adviser receives a private **Chemistry report**. Each comparable question receives a mark out of 100, with partial credit based on existing answer comparison rules and the distance between ordered choices. The overall percentage is the equally weighted average. Matching choices, small differences, differences to explore and unscored topics accompany it. Earlier published reports require adviser review and republication before their calculation changes for participants. Private, health, open and written answers are excluded from this measure. The adviser can preview and explicitly publish the percentage and topic lists to both participants, then stop sharing. Individual answer choices and written replies stay private. This percentage has not been validated to predict marriage outcomes.

The adviser can filter the submitted choices by agreement, difference or items to clarify. A bilingual classifier ranks questions against the current topic and interprets written responses conservatively. Health items and explicit private requests are excluded from this comparison. The adviser can move a neutral title to the shared topic field and update the session. Full answers and prompts stay on the adviser screen.

For optional live AI, both participants must select **Allow AI for this session** after the conversation starts. The adviser joins audio, selects the spoken language, then selects **Start live AI**. The first download is about 66 MB. On the adviser’s device, Whisper Tiny transcribes short windows of participant audio. The guide identifies relevant submitted answers and suggests points for clarification. The adviser should verify the excerpts, particularly for dialects and overlapping speech. No compatibility prediction is made.

Local checks used isolated Chrome profiles and synthetic speech. The pilot has no TURN relay. Physical phones and separate mobile networks still need testing. Cases expire after 30 days and are purged on the next private API request, or sooner through owner deletion. Parent approval is a participant declaration, not independent identity verification.

## Try each public demo sign-in

Scroll to the last slide or choose **Sign in**, then select **Looking for a partner** or **We have a partner**. Enter only a first name or nickname and select male or female. The name stays in this tab and is cleared by sign-out. It is not sent to the server. This is a visitor entry for a fictional prototype and does not authenticate an identity.

Open **Demo accounts and adviser** to pick one of three fictional accounts. The design changes as soon as you select a role. Use the simulated UAE PASS button to continue. No password, ID or verification code is requested.

| Account | Design | First screen |
| --- | --- | --- |
| Khalid | Heritage & Trust, with ivory and deep green | Choose a path |
| Maryam | Contemporary & Welcoming, with plum and peach | Choose a path |
| Noura | Premium & Minimal, with bronze and ink | Open an assigned sample case |

Noura’s standalone workspace has two sample submissions to compare. The participant journey also includes a private adviser preview using the current fictional case. Returning to the participant restores their design. To try another sign-in, select the name in the header and **Switch demo account**. Changing accounts or signing out clears this tab’s current journey.

## Presentation shortcuts

After signing in, choose **Demo shortcuts** in the header (**Demo** on phones). Jump to the questionnaire, priorities, matches, conversation approvals, simulated call, adviser workspace, engagement plan, engagement adviser, engagement call, report or final survey. Presentation mode uses a separate sample journey and labels simulated steps. **Return to my journey** restores the previous screen, saved answers and name, including after a reload. An interrupted call resumes paused. Presentation jumps and finishes do not add completion or survey records to the public totals. The original sign-in still counts once per browser.

## Two processes

[Open the process map](https://wifaq-journey.recentmango64.chatgpt.site/process-map). The build also writes a standalone bilingual map to `output/Wifaq-Process-Map.html`.

Select a journey on the landing page before entering a name and gender.

- **Selecting & matching.** Answer the questionnaire, set priorities, review and submit. Select a fictional match, simulate their acceptance, then try or skip one optional conversation before engagement. This conversation needs both participants’ and both guardians’ approval. Each person decides whether to meet. Record the family meeting and engagement as the adviser.
- **Engagement directly.** Enter a fictional partner’s first name, complete and submit your questionnaire, then choose **Simulate partner sign-in**. The other example participant reviews and submits their answers separately. There is no matchmaking step. Role switching is a visible simulation in one tab.

Both routes enter the same engagement workspace. Matching participants reuse both submissions without answering again. Direct entrants submit both before the adviser can compare them. A new programme consent covers engagement sessions.

Open the demo adviser view to compare private submissions, topic percentages, agreements and gaps. The adviser sets session topics and a demo appointment. The participant call screen shows both participants, Noura and the active topic. End the session, write a shared recap and add the next session. The plan supports repeated sessions without repeating the questionnaire.

Adviser notes and questionnaire answers remain separate from shared recaps and the final report. The adviser issues a sample opinion, shared reasons and next steps after reviewing completed sessions. Participants can download the shared report and finish the journey to answer the optional visitor survey. Either person can request private support or withdraw.

## Session-count reference

The default draft plan is **six sessions**, using the published extended PREP format as a planning reference. That format has six weekly sessions of 2–2.5 hours. Other studied programmes use different lengths, including four two-hour sessions. These sources do not establish a universal average or minimum for getting to know a partner, and Wifaq is not PREP or an evaluated reproduction of its curriculum.

The demo enforces no speaking-hour minimum. It permits the adviser to review the plan, add sessions and document a closing opinion. Professional curriculum review and local evaluation are needed before adopting a completion requirement. See [Session-reference.md](product/flow/Session-reference.md) for sources and limits. The source reference is also visible inside the engagement workspace and process map.

## What works

The question flow, conditional questions, reviews, matching filters, scoring, saves, limits, case transitions, timers and local report download run in your browser. There are 52 bilingual prompts, including 16 additions. One is conditional. Six private prompts, including every health prompt, are excluded from the score. The rest of the additions describe practical preferences within the existing topics. The original 36-question acceptance fixture yields 74.2 and 71.5 in the two directions and 72.8 mutual alignment. The expanded sample yields 76.0. Scores describe preferences and cannot predict whether a marriage will succeed.

The two named example participants and 40 more fictional profiles form the initial pool. If too few qualify, the demo can generate more fictional candidates. Every recommendation still passes the same rules. A named introduction bypasses automated ranking. It does not contact or identify a real person.

## Privacy and boundaries

Use fictional data only. Identity, approval, invitations, audio, AI notes, role changes and professional opinions are simulations. The demo runs without an account. The standalone download works offline. Role separation here is for demonstration. Anyone using the same tab can switch roles. Session storage, when available, keeps the demo through reloads. A reset clears the journey in this tab. Reports you explicitly download remain on your device.

The person receiving an introduction sees an abbreviated profile and shared themes. Private answers, free text, notes and health information stay out of participant profiles and printable reports. The simulated adviser view compares private submissions. The conversation is optional. The optional pre-engagement call can be completed only once. Engagement sessions are a separate, repeatable programme. The shared report contains the selected discussion topics, shared recaps and the opinion written in the demo adviser view. Private questionnaire answers and adviser notes are excluded from its download.

## Live homepage counters

The hosted homepage opens on **Private invitations**. These totals cover unexpired cases across all advisers. Deleting a case or reaching the 30-day expiry removes its contribution. The offline file only shows local demo activity.

- **Private cases** counts each case once from creation, including pending invitations.
- **Registered** counts each account created through an invitation once. Unused invitations and repeat sign-ins add nothing.
- **Reached final step** counts participants who opened the final adviser report and optional survey. Issuing a report or sharing chemistry alone does not count. Previous survey responses also confirm a visit. Earlier views without a survey cannot be reconstructed.
- **Participant rating** shows the response count and, from three responses, the overall score out of ten. **Rating breakdown** shows how much people liked Wifaq and whether they thought it would work in their community. Both questions count equally and each account contributes only its latest answers. The public API omits names, identifiers, individual ratings, chemistry scores and questionnaire answers.

Select **Demo** to see browser sign-ups, finishes and ratings separately. The first participant sign-in counts as a registration. Opening the adviser workspace does not add a registration. A completion counts after selecting **Finish journey and rate Wifaq** on the engagement report. Stopping or withdrawing does not count as completion. The homepage refreshes every 15 seconds while visible and on return.

A random ID and milestone flags stay in browser storage across resets. The website receives only that ID and the milestone for each count. The database stores hashes for duplicate detection. Reloading, repeating a demo or retrying a request with the same ID counts once. Separate devices, cleared storage and shared browsers can affect the totals. The sign-up and finish totals measure demo use and cannot verify people, marriages or external testers. The offline file shows local activity only.

## Demo ratings

After reviewing the engagement report and finishing the journey, visitors can optionally rate their liking of Wifaq and its fit in their community from 1 to 10. The homepage publishes the two averages, an equally weighted overall average and the response count. No ratings is shown as a dash rather than zero. Scores are opinions and do not demonstrate marriage outcomes or tester eligibility.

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
node product/flow/invited.test.mjs
node product/flow/survey.test.mjs
node product/flow/custom.test.cjs
node product/flow/phase-two.test.cjs
node product/flow/shortcuts.test.cjs
```

To package the hosted version, run `python3 product/flow/package.py /path/to/sites-checkout` with a dedicated Sites checkout and its own project manifest. It embeds the built HTML in the Worker and includes the schema in `product/flow/drizzle`. The database binding is `DB`. The offline file works independently.

The HTML contains the Wifaq artwork, DM Sans, Readex Pro, Amiri, Cormorant Garamond, Noto Naskh Arabic and Lucide glyphs. Font and icon notices are included in the file and the licenses directory.
