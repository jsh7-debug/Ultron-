# J.A.R.V.I.S. owner acceptance checklist

Run these checks on the deployed website after signing in. The automated test suite already covers the server-side behaviours; this checklist focuses on the real interface and device behaviour.

## 1. Sign-in and sessions
- [ ] Login page shows the correct J.A.R.V.I.S. branding and owner welcome text.
- [ ] Correct password signs in.
- [ ] One incorrect password attempt shows a clear error without breaking the page.
- [ ] Refreshing the page keeps a valid session.
- [ ] Logging out returns to the login screen and stops microphone capture and spoken output.
- [ ] After logout, protected chat/history requests cannot be used from that session.

## 2. Chat and intelligence
- [ ] Send a normal message and confirm the reply appears progressively.
- [ ] Confirm the reply begins speaking before the full on-screen response has finished when VOICE is on.
- [ ] Ask a follow-up using “it”, “that” or “we discussed” and check that J.A.R.V.I.S. follows the conversation.
- [ ] Continue a conversation beyond 20 messages and check that older context is still useful.
- [ ] Ask J.A.R.V.I.S. to forget a saved non-sensitive profile preference, then check it no longer uses that preference.
- [ ] Check that normal short conversations still work without a visible delay from background memory work.

## 3. Conversation management
- [ ] Start a new chat and confirm it has a separate history entry.
- [ ] Open a previous conversation and confirm its messages appear.
- [ ] Rename a conversation and confirm the new title remains after reloading history.
- [ ] Try an empty title and confirm it is rejected clearly.
- [ ] Export the visible conversation and open the downloaded text file.
- [ ] Copy the latest assistant reply and paste it into a temporary note.
- [ ] Delete a selected old conversation and confirm it disappears from history.
- [ ] Delete the current conversation and confirm its messages and saved summary are removed.
- [ ] Use CLEAR and confirm it clears the current conversation without signing out.

## 4. Voice
- [ ] Turn VOICE ON and confirm the enabled announcement is audible.
- [ ] Send a message and confirm spoken output follows the streamed response.
- [ ] Turn VOICE OFF and confirm speech stops.
- [ ] Try the waveform microphone button and confirm it records, detects speech, stops after three seconds of silence and transcribes the message.
- [ ] If microphone access or transcription is unavailable, confirm J.A.R.V.I.S. explains the issue and offers a keyboard-dictation fallback.
- [ ] Check the selected voice is British English where the device provides an en-GB voice.

## 5. Display preferences
- [ ] Cycle message text size through 14, 16 and 18.
- [ ] Refresh and confirm the selected text size is retained.
- [ ] Turn COMPACT ON and confirm message spacing reduces.
- [ ] Refresh and confirm compact mode is retained.
- [ ] Confirm the cyan colour scheme remains consistent.

## 6. Owner controls and resilience
- [ ] Use SHUT DOWN and confirm chat input and any active voice session are paused.
- [ ] Try sending while paused and confirm the server refuses the request.
- [ ] Use RESTORE and confirm chat works again.
- [ ] Scroll up through a long conversation and confirm new replies do not forcibly pull the view to the bottom.
- [ ] Confirm the message box grows for longer text and remains usable on a small screen.
- [ ] Check the page in iPhone Safari in portrait and landscape, then on a desktop browser.

## 7. Report results
For any failed check, note:
- The section and checkbox that failed.
- What you expected to happen.
- What actually happened.
- Whether it happened every time or only once.

Do not share your owner password or session token in a bug report.
