# <img src="product/web/mark.svg" width="40" alt=""> Wifaq · وِفاق

**Watch the Tatweer demo** · 69 seconds · English captions · Unmute for narration

https://github.com/user-attachments/assets/c36490d3-651c-4307-b547-cf3562cafd6c

**An Arabic and English platform for guided conversations before marriage in the UAE.**

[Try the English demo](https://wifaq-journey.recentmango64.chatgpt.site/#en) · [Try the Arabic demo](https://wifaq-journey.recentmango64.chatgpt.site/#ar) · [See both journeys](https://wifaq-journey.recentmango64.chatgpt.site/process-map) · [Run offline](#run-offline)

When both families expect a Friday visit, how will a couple find time for each other? Wifaq helps people discuss everyday decisions like this before signing a marriage contract.

**One questionnaire connects introductions and engagement.** Each person answers separately. During engagement (*khitbah*), the adviser uses those same answers to guide a conversation without identifying who raised a concern. Couples who already know each other can skip matching entirely.

> **Tatweer · Community track · Working MVP**
>
> Use fictional details in the public demo. Anyone in the same tab can switch roles. The separate, invitation-only pilot uses individual accounts. The couple makes the final decision.

## Why discuss expectations early?

In 2021, Abu Dhabi’s Department of Community Development (DCD) reported that [**45% of respondents**][wellbeing] to its second Quality of Life survey described quality time with family as short or very short. This figure covers the full survey population. DCD also identified [poor communication, difficulty resolving conflict and delays in seeking counselling][tegahwa] among issues associated with divorce.

UAE.Stat recorded [**4,691 divorce cases**][divorces] across all nationalities in the UAE in 2024. That count provides national context. It cannot establish a divorce rate, explain individual cases or show that Wifaq prevents divorce.

Wifaq focuses on decisions couples can discuss early, including how to balance work and family visits, when to resume a difficult conversation and when to ask for help.

### Who benefits in Al Dhafra and across the UAE?

Wifaq is designed for adults considering marriage, engaged couples and family advisers throughout the UAE. Al Dhafra residents are part of that national audience. Parents and guardians have a role in approvals without needing access to questionnaire responses.

In 2025, DCD and Majalis Abu Dhabi held a [Medeem and Numou awareness session at Madinat Zayed Majlis][majlis] in Al Dhafra. By January 2026, [Medeem’s premarital programme had served more than 2,200 Emirati men and women][medeem] overall. Wifaq has no measured Al Dhafra outcomes.

## What changed after user testing

**Two people outside the team tried both paths**, exploring suggested matches and entering engagement preparation directly. They raised a concern that someone could manipulate questionnaire responses.

We made answers private between partners to limit copying. In the invitation-only pilot, each person can review their own draft. The server locks answers on submission. Only the assigned adviser can compare both submissions and can share a neutral topic without showing either person’s choices.

The [automated pilot tests](product/flow/pilot.test.mjs) check that advisers cannot read drafts, partners cannot retrieve each other’s answers and submitted answers cannot be overwritten. These controls cannot verify honesty. The effect on how people answer remains unmeasured.

## How Wifaq works

1. **Choose a starting point.** In the demo, look for an introduction or start engagement preparation with a fictional partner.
2. **Answer independently.** The [bilingual questionnaire](product/flow/questions.json) has 52 prompts, one conditional. Write, review and edit answers before submitting. Six private prompts, including all health questions, stay out of matching scores.
3. **Explore introductions, if needed.** Set priorities and review up to five fictional matches at a time. After mutual selection, the pair can skip or request one conversation before engagement. It requires both participants’ consent and approval from one parent or guardian on each side. Each person decides whether to meet. After the family meeting, the demo adviser can record the engagement.
4. **Plan the engagement sessions.** Both routes reuse submitted answers. The demo requests fresh approvals. The adviser compares agreements and differences, selects topics, schedules a session and writes a shared recap. The plan can include several sessions.
5. **Review next steps.** The adviser writes an opinion with reasons and next steps. The demo’s downloadable report leaves out questionnaire answers and private adviser notes. Participants can optionally rate the experience and its fit in their community.

> “What would a month with time for both families and for yourselves look like?”
>
> The [pilot adviser guide](product/flow/pilot-guide.js) suggests this question for **Family visits**. The adviser can share the topic alone, then let the couple work out a schedule.

## What works today

| Capability | Public demo | Invitation-only pilot |
| --- | --- | --- |
| Entry | Fictional profiles and role switching in one browser tab. UAE PASS is simulated. | An owner creates a case for two adults. Each receives a single-use invitation and a personal return code. |
| Questionnaire | In-browser answers, priorities, two-way matching and separate simulated submissions. | Server-saved drafts and independent submissions for an invited pair. |
| Consent and audio | Simulated partner decisions, family approvals and calls. | Both people consent and each declares family approval. Guardian identity is unverified. Optional live WebRTC audio works between browsers. Either participant can stop the session. |
| Adviser tools | Simulated appointments, repeat sessions, recaps and downloadable sample report. | Assigned cases, topic comparison, live prompts, a shared written report and optional publication of a separate alignment summary. |
| Feedback | The hosted demo stores optional page comments and ratings. The offline file offers local ratings and copying of comments. | A two-question survey follows the report. Public averages appear after at least three responses. |

The demo ranks fictional candidates using both people’s preferences. The pilot’s **Chemistry report** averages scores across comparable responses, with partial credit for some differences. It excludes health, private and free-text answers. The adviser must explicitly publish the summary for participants to see it. Neither score predicts whether a marriage will succeed.

**Optional speech assistance** runs on the adviser’s device using Whisper Tiny, Transformers.js and WebAssembly. Both participants must opt in for that session and the adviser must start it. Short excerpts help the adviser find relevant questions. The app stores no recording or permanent transcript. Advisers should check interpretations with the speakers, especially for dialects and overlapping speech.

## Try the MVP

### Run offline

Download the repository and open [output/Wifaq-Journey.html](output/Wifaq-Journey.html) in a modern browser. Choose **English** in the header. No server, account, installation or API key is needed. The [process map](output/Wifaq-Process-Map.html) also works offline. Private sign-in requires the hosted service.

### Walkthrough for judges

1. Choose **Sign in** → **I’m looking for a partner**. Enter a fictional nickname, select a gender and choose **Start your journey**.
2. Select **Try with sample answers**. Review a response, choose **Confirm and submit** and inspect the suggested profiles.
3. Open **Demo shortcuts** (**Demo** on phones) → **Conversation approvals**. Leave one approval unchecked and try **Choose a time**. Scheduling should remain blocked. Select all four to continue, or choose **Continue without a session**.
4. Use **Demo shortcuts** → **Engagement adviser** to inspect the comparison. Then choose **Demo shortcuts** → **Adviser report** → **Download shared report**. Look for the next steps on housing and finances. Private answers and adviser notes should be absent.
5. Choose **Return to my journey** to restore your original state. To try direct entry, open the name menu, select **Switch demo account** and choose **We have a partner and want to know each other better**. Enter fictional names, submit one questionnaire and select **Simulate partner sign-in** for the other.

For a separate test with individual accounts, see the [private pilot guide](product/flow/PRIVATE-PILOT.md). Use fictional records and separate browser profiles. Keep invitation links and return codes private.

## Build and test

From the repository root, use Python 3 for the build and Node.js 24 for tests. The build uses the Python standard library. The server tests use Node’s built-in SQLite support with temporary data.

```sh
python3 -B product/flow/build.py
node --test product/flow/engine.test.cjs product/flow/gender.test.cjs \
  product/flow/graded.test.cjs product/flow/pilot-guide.test.cjs \
  product/flow/pilot-analysis.test.cjs product/flow/*.test.mjs
```

For browser checks, install Google Chrome and Playwright. The following commands use a macOS shell. Some scripts write screenshots to `/private/tmp`.

```sh
npm install --no-save --package-lock=false playwright@1.62.1
node product/flow/full.test.cjs
node product/flow/phase-two.test.cjs
node product/flow/shortcuts.test.cjs
node product/flow/pilot-browser.test.cjs
```

**Verified on 19 December 2026.** The build reproduced all three bundled HTML files byte for byte. The Node command passed **41 checks** with zero failures or skips. Chrome exercised the full questionnaire, both entry routes in both languages, consent controls, report privacy and journey restoration. All three participants in the simulated call received audio in separate Chrome profiles. The test used fake microphones and a simulated speech model. Physical devices, separate mobile networks and live speech accuracy still need evaluation.

## Technical architecture

This release uses [`product/flow`](product/flow/). The wider development project also contains a separate Python service with SQLite or PostgreSQL and a SwiftUI client. Neither is required for this web MVP.

| Layer | Implementation |
| --- | --- |
| Browser | HTML, CSS and JavaScript with Arabic right-to-left and English left-to-right layouts. [Matching](product/flow/engine.js) and [engagement](product/flow/engagement.js) run locally in the demo. Session storage preserves the journey through reloads when available. |
| Build | [Python build script](product/flow/build.py) bundles the interface, catalogue, fonts and illustrations into the demo, process map and private client. Only the first two work standalone. |
| Hosted service | A [Cloudflare Worker](product/flow/worker.mjs) serves the pages, counters and optional feedback. The [pilot API](product/flow/pilot-worker.mjs) checks access for each case. [SQL migrations](product/flow/drizzle/) define the Cloudflare D1 tables. |
| Live sessions | [WebRTC audio](product/flow/pilot-audio.js) uses server-mediated signalling. An optional TURN relay requires separate credentials. A [browser worker](product/flow/pilot-speech-worker.js) handles opt-in transcription. |

### Hosted pilot setup

1. Build the HTML files. Prepare a separate Sites checkout with its own `.openai/hosting.json` and trusted host sign-in for advisers.
2. From the Wifaq root, run `python3 product/flow/package.py /path/to/sites-checkout`. Replace the path with that checkout. The packager writes the Worker, configuration and migrations there.
3. Bind Cloudflare D1 as `DB`, apply the numbered migrations in order and set `WIFAQ_ADVISER_EMAIL` as a runtime secret. Deploy the packaged Worker through the host. Follow the [private pilot guide](product/flow/PRIVATE-PILOT.md) to assign advisers, create invitations and configure optional audio relay.

Hosted demo milestones use a random browser identifier. The homepage separates browser activity from invited accounts. Neither count identifies independent testers. The pilot stores names or nicknames, questionnaires, declarations, reports and ratings in D1. Cases expire after 30 days. The next private API request removes expired records from the application database. An owner can delete a case sooner. Never commit real case data, invitation links, credentials or database exports.

## Proposed impact and adoption

The goal is to help couples identify differences early and make informed decisions together. UAE government family services could evaluate Wifaq as an optional part of existing marriage preparation, including programmes such as Abu Dhabi’s Medeem. No agency has adopted or endorsed Wifaq.

A future evaluation could ask each person privately, before and after a session, to describe one expectation their partner chose to share. Their partner would confirm whether the description was accurate. Other measures could include freedom to disagree or stop, unresolved concerns and adviser time per case.

The pilot currently limits each owner to **20 cases**. Expansion would require review by qualified local advisers, privacy and accessibility assessments, testing across mobile networks and evidence that staff can support the workload.

## Sources and credits

- Abu Dhabi DCD, [Family Wellbeing Strategy and Quality of Life findings][wellbeing], 15 April 2021, and [Tegahwa pilot and research findings][tegahwa], 26 July 2021.
- UAE.Stat, Federal Competitiveness and Statistics Centre, [Divorce Cases by Nationality][divorces], UAE total for 2024.
- Abu Dhabi Media Office, [Medeem and Numou community sessions][majlis], 21 June 2025, and [programme participation figures][medeem], 7 January 2026.

AI tools assisted development and illustration. The repository includes [font and icon licences](licenses/).

[wellbeing]: https://www.addcd.gov.ae/en/Media-Center/News/Key-Social-Challenges-Prompting-the-Development-of-the-Abu-Dhabi-Family-Wellbeing-Strategy
[tegahwa]: https://addcd.gov.ae/Media-Center/News/DCD-and-FDF-Launch-Pilot-Phase-of-Tegahwa-Initiative
[divorces]: https://uaestat.fcsc.gov.ae/vis?df%5Bag%5D=FCSA&df%5Bds%5D=FCSC-RDS&df%5Bid%5D=DF_DV_NA&df%5Bvs%5D=1.5.0&dq=.A....&fc=FCSC+-+Statistical+Hierarchy&fs%5B0%5D=FCSC+-+Statistical+Hierarchy%2C0%7CDivorces%23VTS_DIV%23&lc=en&pd=2015%2C&pg=0&snb=1&to%5BTIME_PERIOD%5D=false
[majlis]: https://www.mediaoffice.abudhabi/en/community/department-of-community-development-partners-with-majalis-abu-dhabi-to-hold-awareness-sessions-about-medeem-and-numou/
[medeem]: https://www.mediaoffice.abudhabi/en/community/department-of-community-development-highlights-achievements-of-medeem-initiative-and-numou-programme/
