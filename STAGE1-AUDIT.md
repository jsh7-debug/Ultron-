# Stage 1 — Reliability and Speed Audit

Audit date: 2026-12-23

This is a source-level audit of the current `main` branch. It is not a claim that every browser/device path has been manually tested.

## Confirmed architecture

- Static client: `index.html`, `style.css`, `app.js`.
- API: Cloudflare Worker in `worker.js`.
- AI inference: Workers AI binding named `AI`.
- Persistent storage: KV binding named `MEMORY`.
- Website routing: `site-worker.js` forwards `/api/*` to the API Worker and serves static assets otherwise.

## Findings to address

### P1 — Separate conversation identity from login-session identity

The API currently uses the authenticated session ID as the conversation ID (`chat:<sessionId>`). This couples chat continuity and history to a 12-hour login token. Introduce independent conversation IDs, keep ownership checks server-side, and make the active conversation explicit in the client. Preserve existing history during migration.

### P1 — Add regression tests before changing streaming and history

The client and Worker depend on a particular Server-Sent Events payload shape. Add tests for chunk boundaries, multi-line events, final unterminated events, empty/error streams, history pagination, session expiry, logout revocation, and owner-only access.

### P2 — Make voice capability reporting more precise

The client correctly detects whether the browser exposes Web Speech recognition, but iPhone browser support is inconsistent. Distinguish speech output support from speech input support and show a clear in-app explanation instead of relying on an alert. Keep voice recognition sign-in as a future convenience layer only, never the sole authentication factor.

### P2 — Improve observability without logging private conversation content

Deployment status can be inspected, but Worker logs and traces are currently disabled. If observability is enabled, record only operational metadata and error categories; do not log passwords, session tokens, voice data, or message contents.

### P2 — Review request and session protections

Retain the existing password-attempt throttle and signed, revocable sessions. Add tests for malformed/oversized requests, expiry, logout revocation, and concurrent login attempts. Review whether rate limiting needs a stronger shared coordination mechanism before exposing the API more broadly.

## Recommended implementation order

1. Build tests around current behaviour and document expected compatibility.
2. Refactor conversation IDs independently from authentication sessions, with backward-compatible history reads.
3. Harden and test SSE parsing and cancellation/error handling.
4. Improve voice capability UI and accessibility.
5. Add privacy-preserving operational monitoring.
6. Run browser/device regression checks and verify both website and API deployments.

## Release rule

A Git commit is not proof of a successful deployment. Verify the deployed version and test login, chat, history, new chat, logout, pause/restore, and supported voice paths before calling a release complete.
