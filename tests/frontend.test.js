import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, app, css, worker] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../app.js", import.meta.url), "utf8"),
  readFile(new URL("../style.css", import.meta.url), "utf8"),
  readFile(new URL("../worker.js", import.meta.url), "utf8")
]);

test("conversation management controls are present and wired", () => {
  for (const id of ["historySelect", "renameChatBtn", "deleteChatBtn", "exportChatBtn", "copyLastBtn"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
    assert.ok(app.includes('getElementById("' + id + '")'));
  }
  assert.match(app, /method:\s*"PATCH"/);
  assert.match(app, /method:\s*"DELETE"/);
  assert.match(app, /createObjectURL/);
});

test("readability preferences are persisted and applied", () => {
  assert.match(html, /textSizeBtn/);
  assert.match(html, /densityBtn/);
  assert.match(app, /neptune_text_size/);
  assert.match(app, /neptune_compact_mode/);
  assert.match(css, /--message-size/);
  assert.match(css, /compact-mode/);
});

test("voice controls and quick prompts remain available", () => {
  assert.match(html, /voiceToggle/);
  assert.match(html, /voiceBtn/);
  assert.match(app, /createStreamingSpeaker/);
  assert.match(app, /MediaRecorder/);
  assert.match(app, /\/api\/transcribe/);
  assert.match(app, /getUserMedia/);
  assert.match(html, /Summarise chat/);
  assert.match(html, /Explain simply/);
  assert.match(html, /Make a plan/);
});

test("voice button uses waveform icon and recorder-first input", () => {
  assert.match(html, /class="wave-icon"/);
  assert.match(html, /id="voiceBtn"/);
  assert.ok(app.includes('mic.setAttribute("aria-label", state === "listening" ? "Listening to you" : state === "processing" ? "Processing voice message" : "Start voice conversation");'));
  assert.match(app, /getUserMedia/);
  assert.match(app, /mediaRecorder\.start\(250\)/);
  assert.match(app, /Processing your message…/);
  assert.match(css, /\.voice-button\.is-listening/);
  assert.match(css, /@keyframes wave-pulse/);
});

test('voice mode can automatically submit transcribed speech and resume listening after replies', () => { assert.match(app, /voiceConversationActive = true/); assert.match(app, /form\.requestSubmit\(\)/); assert.match(app, /jarvisContinueVoice/); assert.match(app, /finish\(\(\) =>/); });


test("voice mode ends each turn after three seconds of detected silence and resumes listening", () => {
  assert.ok(app.includes("const SILENCE_END_MS = 3000"));
  assert.ok(app.includes("analyser.getByteTimeDomainData(samples)"));
  assert.ok(app.includes("Date.now() - silenceStartedAt >= SILENCE_END_MS"));
  assert.ok(app.includes("setTimeout(window.jarvisContinueVoice, 250)"));
  assert.ok(app.includes("noiseFloor = noiseFloor * 0.92 + rms * 0.08"));
  assert.ok(app.includes("speechFrames >= 3"));
  assert.ok(app.includes("Math.max(0.035, noiseFloor * 3.2)"));
  assert.doesNotMatch(app, /remaining.*seconds of silence/);
});


test("J.A.R.V.I.S. branding and cyan theme are present", () => {
  assert.ok(html.includes("J.A.R.V.I.S."));
  assert.match(html, /Just A Rather Very Intelligent System/);
  assert.match(css, /--accent:#00dff5/);
  assert.match(css, /--accent-strong:#009bb5/);
});


test("voice capture is stopped and discarded when the owner signs out or pauses the system", () => {
  assert.match(app, /window\.jarvisStopVoice = \(message =/);
  assert.match(app, /shutdownActive && typeof window\.jarvisStopVoice === "function"/);
  assert.match(app, /if \(typeof window\.jarvisStopVoice === "function"\) window\.jarvisStopVoice/);
  assert.match(app, /recordedChunks = \[\];/);
  assert.match(app, /toggle\.textContent = "VOICE OFF"/);
});

test("history view and new chat keep all composer controls in sync", () => {
  assert.match(app, /viewingHistory = true;\s*viewingConversationId = id;\s*setSignedIn\(true\)/);
  assert.match(app, /viewingHistory = false;\s*viewingConversationId = null;\s*setSignedIn\(true\)/);
});


test("voice turn detection responds after three seconds of silence", () => {
  assert.match(app, /const SILENCE_END_MS = 3000;/);
});

test("side menu contains navigation controls and supports closing", () => {
  for (const id of ["menuToggle", "sideMenu", "menuClose", "menuBackdrop"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(app, /menu\.classList\.toggle\("is-open", open\)/);
  assert.match(app, /event\.key === "Escape"/);
  assert.match(css, /\.side-menu\.is-open/);
  assert.match(css, /\.menu-backdrop/);
});

test("voice mode shows live interim transcript and auto-submits after three seconds", () => {
  assert.match(app, /live\.interimResults = true/);
  assert.match(app, /input\.value = visible/);
  assert.match(app, /setTimeout\(\(\) => \{/);
  assert.match(app, /}, SILENCE_END_MS\)/);
  assert.match(app, /form\.requestSubmit\(\)/);
});
test("owner football team is restored to shared long-term profile memory", () => {
  assert.match(worker, /updatedProfile\.favouriteFootballTeam = "Manchester United"/);
  assert.match(worker, /env\.MEMORY\.put\(profileKey, JSON\.stringify\(updatedProfile\)\)/);
});
