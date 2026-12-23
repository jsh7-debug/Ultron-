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


## Implementation and verification update — 2026-12-23

### Implemented
- Conversation IDs are now independent of the 12-hour login session token.
- A new conversation can be started directly from the main chat screen.
- Existing conversations remain readable through server history, including legacy session-keyed conversations.
- The owner can delete the active conversation from both the browser cache and KV history.
- CORS preflight explicitly permits the DELETE method used by the conversation-clear action.
- Login and chat request bodies have bounded byte limits; oversized payloads return HTTP 413.
- The existing login attempt throttle, signed sessions and server-side logout revocation remain in place.
- Voice-input fallback now appears in an accessible in-page status region instead of a blocking alert.
- Frontend cache versions were advanced for the updated assets.

### Automated verification
- JavaScript syntax checks passed.
- Frontend element/asset checks passed.
- Worker tests cover health response, protected routes, login/session lifecycle, login throttling, separate conversation IDs, history list/read/delete, request-size limits, origin rejection and DELETE CORS preflight.
- The combined CI run passed on commit `4ebfc238a9728d1ad6ada5940f6f3dad1c83dc42`.
- GitHub Pages build and deployment completed successfully on that commit.
- The updated API Worker was deployed to Cloudflare with its AI and KV bindings retained.

### Remaining release sign-off
Automated tests cannot reproduce every real iPhone browser/device behaviour. A real-device acceptance pass is still required for login, chat streaming, new chat, history, clear, logout, pause/restore and voice output. iOS Safari does not consistently expose the Web Speech recognition API; the current supported fallback is iOS keyboard dictation. Worker logs and traces remain disabled; this avoids collecting private conversation content without an agreed operational logging policy.

**Stage 1 status:** implementation and automated CI checks are complete; real-device acceptance remains the final sign-off item.
