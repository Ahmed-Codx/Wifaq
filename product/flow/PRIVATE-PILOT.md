# Wifaq private couples trial

Open https://wifaq-journey.recentmango64.chatgpt.site/adviser and sign in using the ChatGPT account that owns this Site. Adviser authorization is separate from identity: the server requires the trusted hosting identity email to match the runtime secret `WIFAQ_ADVISER_EMAIL`. Cases are then bound to the stable hosting user ID that created them. Changing the authorized email does not transfer existing cases.

## Run the two-couple trial

1. Create “Couple A”. Save the two invitation links shown once. Send each person only their own link.
2. Repeat for “Couple B”. Invitations belong to their case and slot; each works once and expires seven days after case creation.
3. Each person joins on their own phone with a name or nickname, gender and explicit trial consent. No further profile fields are required. They must save the secret return code shown once. The code signs them in at `/private`, including on another device.
4. Each person completes and reviews the questionnaire independently. Selecting an answer advances immediately. Custom text and “discuss privately” are available. Drafts are saved server-side and remain hidden from the adviser until submission. Submitted answers are locked. The other participant never receives them.
5. Both participants record conversation consent and declare parent/guardian approval. These approvals are self-reported, not independent guardian verification.
6. In your adviser case, open **Compare submitted answers**, choose a conversation topic and start the session. Each device updates within about five seconds. Each person explicitly joins microphone audio; there is no automatic microphone activation.
7. Change topics as needed. End the session, or let a participant stop it by withdrawing session consent. No withdrawal reason is shown to the other person. Re-consent is required before restarting.
8. Write the shared report carefully: both participants receive exactly that text. Private questionnaire data are not automatically included. This is an adviser opinion, not a validated prediction or a decision on the couple’s behalf. Participants can rate enjoyment and community suitability out of ten.
9. Delete a case when the trial is over. All member credentials, answers, signaling and feedback for that case are removed from the live database.

## Security and data boundaries

- This is an invite-only pilot, separate from the public sample profiles and simulated UAE PASS sign-in. Its production APIs have no sample-fill or client-selected adviser role.
- Every case API authorizes the requester on the server. Cloudflare D1 does not provide PostgreSQL-style RLS policies; authorization is enforced in the Worker before scoped queries. Tests cover cross-couple access, adviser ownership, partner answer access, draft visibility and prohibited writes.
- Invitations, private return codes and session tokens use cryptographic 192-bit random values. Only SHA-256 digests are stored. Session cookies are HttpOnly, Secure, SameSite=Strict and expire after 72 hours. Return codes remain usable until case deletion/expiry. Keep return codes private. No email-based account recovery exists; a lost code requires adviser-assisted creation of a new case, not disclosure of the other person’s data.
- API replies are not cached. Same-origin checks, request size limits, fixed input validation, scoped rate budgets and bound SQL parameters apply. Neither credentials nor questionnaire content is logged by application code.
- Names, gender, submitted/draft answers, consent declarations, reports and survey ratings are stored in D1. Case access expires 30 days after creation. Cleanup occurs on the next private-pilot API request; there is no scheduled purge. Adviser deletion is immediate at the application database level. Host-managed backups may follow provider retention and are not controlled by application deletion.
- WebRTC audio is browser-to-browser, optional, and not recorded or transcribed. Short-lived signaling contains connection metadata and expires after 15 minutes or session end, with removal on the next API request. A public Cloudflare STUN server assists connectivity; no TURN relay is configured. Some carrier, enterprise or restrictive networks may fail to connect. “Audio connected” is shown only when a peer connection connects; voice indicators use local browser audio energy, not AI.
- No AI model receives private answers or audio. Comparison labels mean same/different selected answers for discussion. Health and private disclosures are excluded from those labels. No validated matching score, marriage prediction or professional accreditation is asserted.
- Public demo counters remain anonymous demo totals and do not count private pilot participants. Survey responses from private cases are not included in public demo averages.

## Verification

`node product/flow/pilot.test.mjs` uses an in-memory SQLite database to test two-couple isolation, owner checks, invitations, secret hashes, cookies, draft/submission boundaries, validation, consent, withdrawal, recipient-scoped signaling, reports, survey, logout, expiry, deletion and rate limiting.

`pilot-browser.test.cjs` uses isolated Chrome profiles, temporary in-memory storage, fake microphones and synthetic answers. It checks adviser entry, two cases, mobile registration, secret return codes, immediate question transitions and custom answers, private comparison, consent, three-person audio, live topics, reports, ratings and Arabic at 320px. It does not establish physical-device or cross-carrier reliability. Test the actual phones and networks before the couples’ session.
