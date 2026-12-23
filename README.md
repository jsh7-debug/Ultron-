# N.E.P.T.U.N.E

**Networked Entity for Protection, Thought, Understanding and Nurturing Excellence.**

N.E.P.T.U.N.E is a mobile-first personal AI workspace built around two goals: providing a capable, useful assistant and keeping human wellbeing and human oversight central to its design.

## Current capabilities
- Mobile-friendly chat interface
- Live AI responses through a Cloudflare Worker
- Persistent profile memory and saved conversation history
- Conversation history browsing with server-side pagination
- Independent conversation IDs that survive login-session changes
- Server-side conversation deletion and history browsing
- Owner-controlled pause and restore controls
- Streamed, progressively rendered assistant replies
- Session-based sign-in with revocable tokens and login throttling
- Request-size limits and automated authentication/history regression tests

## Project structure
- `index.html` — app layout and branding
- `style.css` — responsive ocean-inspired interface
- `app.js` — chat interface, streaming, and conversation management
- `worker.js` — AI API, memory, and chat handling
- `site-worker.js` — website worker and API routing
- `wrangler.jsonc` / `wrangler-site.jsonc` — Cloudflare deployment configuration

## Design principles
1. Help the owner with useful, accurate assistance.
2. Prioritise human wellbeing and responsible behaviour.
3. Keep consequential decisions under appropriate human oversight.
4. Be transparent about limitations and uncertainty.
5. Protect continuity through useful long-term memory and accessible conversation history.
6. Protect private information and keep authentication recoverable by the owner.

## Main development roadmap

### Stage 1 — Reliability and Speed
Make the existing system dependable, responsive and maintainable. This includes fixing regressions, improving response speed, strengthening chat/history behaviour, and adding automated checks before deployment.

### Stage 2 — Intelligence
Improve reasoning, context handling, useful long-term memory, personalisation and the ability to understand natural conversation without relying on brittle command phrases.

**Stage 2 implementation (2026-12-23):**
- Add a rolling long-term summary for older parts of each conversation while retaining the latest turns verbatim.
- Supply that summary and the latest conversation turns together to the model, so short follow-ups and references have better continuity.
- Strengthen the assistant's reasoning instructions: track constraints, distinguish assumptions from facts, check consistency and handle ordinary conversational intent.
- Refresh summaries and extract only stable, explicitly stated, non-sensitive profile facts in a background task.
- Apply a sensitive-topic exclusion list to profile keys and keep summaries bounded in size.
- Keep the existing Workers AI model and KV storage; no new paid service or external data store is introduced.
- Add automated tests for summary retrieval and safe memory extraction.

Stage 2 is complete only after the automated suite and deployed API checks pass. Real-device and owner acceptance checks remain necessary for final sign-off.

### Stage 3 — Chat and Conversation Management
Continue improving conversations, history, organisation, session continuity and controls for managing saved chats.

### Stage 4 — Additional Capabilities and Tools
Add carefully selected capabilities and integrations, with clear permissions and owner approval before consequential actions.

### Stage 5 — Interface and Personalisation
Refine the mobile-first experience, accessibility, visual design, settings and owner-controlled personalisation.

## Improvement Stage — Ongoing
The Improvement Stage is a continuous workstream, not a one-off milestone or a replacement for Stage 2. It runs alongside the main stages and covers ongoing refinements to existing features, user experience, speed, reliability, voice, memory and interface.

Planned improvement work includes:
- Remove avoidable latency and unnecessary sequential AI calls while preserving answer quality.
- Improve stability across iPhone browsers and other supported devices.
- Make voice input and spoken replies more dependable, with clear browser/device capability feedback.
- Explore voice recognition / speaker verification as a convenience layer for owner sign-in. It must never be the only security factor: retain secure fallback authentication and owner-controlled recovery, use consent and privacy-protective handling of voice data, and add liveness / anti-spoofing checks where practical.
- Keep interface behaviour predictable, accessible and easy to control.

## Side workstreams
Side workstreams can be developed alongside the main roadmap when they support the project:
- **Voice-first device concept:** explore a dedicated hands-free N.E.P.T.U.N.E experience, with a physical mute control and an obvious listening indicator. A wake word should be processed locally where practical.
- **Security and privacy:** review authentication, session handling, data minimisation, recovery and human approval independently of feature development.
- **Testing and release quality:** maintain regression tests and verify deployments rather than assuming a successful code push means a successful release.

The existing deployment names, API addresses, storage keys and authentication bindings remain unchanged during the visual rebrand so the live service continues to work.


## Stage 1 verification

Run the automated suite locally with Node.js 22 or later:

```sh
npm test
```

GitHub Actions runs the regression suite on pushes and pull requests. Tests cover authentication, session revocation, login throttling, request-size limits, independent conversation IDs, history listing/reading/deletion, CORS preflight and core frontend regressions.

A passing automated suite does not replace a real-device check. Before Stage 1 is signed off, verify the deployed site on iPhone Safari and desktop browsers, including login, fresh chat, history, clear, logout, pause/restore, streaming, and available voice input/output. Browser speech recognition is not consistently available in iOS Safari; the interface must explain this and allow keyboard dictation as a fallback.


## Delivery update — 23 December 2026

The current implementation adds the following roadmap work:

### Stage 1 — Reliability and Speed
- Retain the existing automated reliability checks and add a dedicated Node.js 22 regression workflow.
- Keep chat output streaming without artificial character-by-character delays.
- Keep browser speech output queued as complete phrases while the reply is arriving.
- Add regression coverage for authentication, session revocation, request limits, history, pause/restore, CORS and the frontend.

### Stage 2 — Intelligence
- Use a bounded rolling conversation history together with a long-term summary and the saved owner profile.
- Exclude sensitive-topic messages from long-term memory prompts and filter profile facts to a small allow-list.
- Refresh summaries periodically rather than making an extra AI request after every message.
- Persist a total message count so summary refreshes continue after the stored 40-message window rolls over.
- Delete a conversation's summary when the conversation is deleted.

### Stage 3 — Chat and Conversation Management
- Rename conversations with server-side title validation.
- Delete a selected conversation, including its saved long-term summary.
- Export the visible conversation as a plain-text file.
- Keep new-chat, history browsing and current-conversation clearing separate.

### Stage 4 — Additional Capabilities and Tools
- Add quick actions for planning, summarising, simplifying explanations and brainstorming.
- Add copy-latest-reply and export-conversation tools.
- External account integrations and consequential actions remain intentionally unconnected until the owner chooses a provider and grants permissions. No paid integration has been added.

### Stage 5 — Interface and Personalisation
- Add persistent message text-size choices (14, 16 and 18 px).
- Add a persistent compact conversation layout.
- Keep the existing navy identity and mobile-first layout.

### Improvement Stage
- Reduce unnecessary background AI work while preserving periodic memory updates.
- Keep the voice experience browser-aware and provide a keyboard-dictation fallback where speech recognition is unavailable.
- Add regression tests for long conversations, sensitive memory filtering and conversation lifecycle operations.

### Side workstreams and boundaries
- **Security and privacy:** automated tests cover authentication, throttling, session revocation, CORS, request-size limits, deletion and memory filtering. A full independent security audit has not been performed.
- **Voice-first / speaker verification:** the existing browser voice input/output remains available where supported. Speaker verification, anti-spoofing and hands-free wake-word operation are not implemented; they need a separate privacy and security design and should not replace password authentication.
- **External integrations:** none are connected. This keeps the project free and avoids granting access to external accounts without a deliberate choice.

See [TESTING.md](./TESTING.md) for the owner acceptance checklist. Automated tests do not replace testing on the actual iPhone and browser.


### Memory and voice repair — 23 December 2026
- Long-term owner context is now stored separately from individual chat histories, so new conversations can receive relevant memory from earlier ones.
- On first use of the shared memory, N.E.P.T.U.N.E. can bootstrap context from a limited sample of existing saved conversations, excluding messages matching the sensitive-topic filter.
- Memory refresh begins earlier and periodically updates the shared owner summary.
- iPhone browsers without the Web Speech Recognition API can record a short voice message with the microphone button and send it to Cloudflare Workers AI Whisper for transcription. Audio is processed for transcription and is not written to N.E.P.T.U.N.E.'s KV chat storage.
- Voice transcription uses the Cloudflare Workers AI free daily allocation where available. The free allowance is shared across the account; if it is exhausted on the Free plan, transcription requests may stop until the allowance resets. No paid upgrade is required for the feature to work within the free allowance.
