import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");
const app = fs.readFileSync("app.js", "utf8");
const css = fs.readFileSync("style.css", "utf8");

test("every literal app.js element lookup exists in the page", () => {
  const ids = [...app.matchAll(/getElementById\(["']([^"']+)["']\)/g)].map(match => match[1]);
  assert.ok(ids.length > 0, "expected the app to reference page elements");
  for (const id of new Set(ids)) {
    assert.match(html, new RegExp('id="' + id + '"'), "missing page element: " + id);
  }
});

test("login copy and current frontend assets are present", () => {
  assert.match(html, /Welcome back Jack/);
  assert.match(html, /Please type in the password to login to N\.E\.P\.T\.U\.N\.E/);
  assert.match(html, /app\.js\?v=[0-9]+/);
  assert.match(html, /style\.css\?v=[0-9]+/);
});

test("composer resizes and stays within its mobile height limit", () => {
  assert.match(app, /input\.addEventListener\("input", resizeComposer\)/);
  assert.match(app, /Math\.min\(input\.scrollHeight, 130\)/);
  assert.match(css, /max-height:130px/);
});

test("stream rendering has no artificial per-character timer", () => {
  assert.match(app, /const reveal = async text => \{/);
  assert.doesNotMatch(app, /setTimeout\(resolve, 4\)/);
  assert.match(app, /reply \+= text;\s*onText\(text\);/);
});

test("automatic scrolling respects the user's scroll position", () => {
  assert.match(app, /followOutput = isNearBottom\(\)/);
  assert.match(app, /if \(followOutput\) messagesEl\.scrollTop = messagesEl\.scrollHeight/);
});

test("server conversations are independent of login sessions", () => {
  assert.match(app, /const CONVERSATION_KEY = "neptune_active_conversation"/);
  assert.match(app, /conversationId: activeConversationId/);
  assert.match(app, /activeConversationId = crypto\.randomUUID\(\)/);
  assert.match(app, /method: "DELETE"/);
});

test("voice output is queued during streaming instead of after the full reply", () => {
  assert.match(app, /const streamingSpeaker = createStreamingSpeaker\(\)/);
  assert.match(app, /streamingSpeaker\.push\(chunk\)/);
  assert.match(app, /streamingSpeaker\\.finish\\(\\(\\) =>/);
  assert.match(app, /function createStreamingSpeaker\(\)/);
});

test("voice fallback is explained in an accessible status region", () => {
  assert.match(html, /id="voiceStatus"[^>]*aria-live="polite"/);
  assert.match(app, /This browser cannot access voice recording/);
  assert.match(app, /SpeechRecognitionAPI/);
});

test("new chat can be started without opening history first", () => {
  assert.match(app, /document\.getElementById\("newChatBtn"\)\.hidden = false/);
  assert.match(app, /if \(busy\) return;\s*viewingHistory = false;/);
});
