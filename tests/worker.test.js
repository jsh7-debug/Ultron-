import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import worker from "../worker.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

class MemoryKV {
  constructor() { this.values = new Map(); }
  async get(key, type) {
    const value = this.values.get(key);
    if (value === undefined) return null;
    return type === "json" ? JSON.parse(value) : value;
  }
  async put(key, value) { this.values.set(key, String(value)); }
  async delete(key) { this.values.delete(key); }
  async list({ prefix = "", limit = 1000 } = {}) {
    const keys = [...this.values.keys()].filter(key => key.startsWith(prefix)).sort().slice(0, limit);
    return { keys: keys.map(name => ({ name })), list_complete: true, cursor: null };
  }
}

let env;
beforeEach(() => {
  env = {
    MEMORY: new MemoryKV(),
    ULTRON_OWNER_PASSWORD: "test-owner-password",
    ULTRON_SESSION_SECRET: "test-session-secret-with-sufficient-entropy",
    AI: { run: async () => ({ response: "Test reply from N.E.P.T.U.N.E." }) }
  };
});

function request(path, { method = "GET", body, token, headers = {} } = {}) {
  const requestHeaders = new Headers(headers);
  if (body !== undefined) requestHeaders.set("Content-Type", "application/json");
  if (token) requestHeaders.set("Authorization", "Bearer " + token);
  return new Request("https://api.example" + path, {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

async function signIn() {
  const response = await worker.fetch(request("/api/login", {
    method: "POST", body: { password: env.ULTRON_OWNER_PASSWORD }
  }), env);
  assert.equal(response.status, 200);
  return (await response.json()).token;
}

test("health endpoint reports the named service", async () => {
  const response = await worker.fetch(request("/"), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).name, "N.E.P.T.U.N.E");
});

test("protected endpoints reject unauthenticated requests", async () => {
  assert.equal((await worker.fetch(request("/api/session"), env)).status, 401);
  assert.equal((await worker.fetch(request("/api/history"), env)).status, 401);
  assert.equal((await worker.fetch(request("/api/chat", {
    method: "POST", body: { message: "hello", conversationId: crypto.randomUUID() }
  }), env)).status, 401);
});

test("login issues a session and logout revokes it", async () => {
  const token = await signIn();
  assert.equal((await worker.fetch(request("/api/session", { token }), env)).status, 200);
  assert.equal((await worker.fetch(request("/api/logout", { method: "POST", token }), env)).status, 200);
  assert.equal((await worker.fetch(request("/api/session", { token }), env)).status, 401);
});

test("invalid login attempts are throttled", async () => {
  for (let i = 0; i < 6; i++) {
    const response = await worker.fetch(request("/api/login", {
      method: "POST", body: { password: "wrong-password" }
    }), env);
    assert.equal(response.status, 401);
  }
  const blocked = await worker.fetch(request("/api/login", {
    method: "POST", body: { password: "wrong-password" }
  }), env);
  assert.equal(blocked.status, 429);
});

test("chat history is isolated by conversation ID", async () => {
  const token = await signIn();
  const firstId = crypto.randomUUID();
  const secondId = crypto.randomUUID();

  const first = await worker.fetch(request("/api/chat", {
    method: "POST", token, body: { message: "First conversation", conversationId: firstId }
  }), env);
  const second = await worker.fetch(request("/api/chat", {
    method: "POST", token, body: { message: "Second conversation", conversationId: secondId }
  }), env);

  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.deepEqual(await env.MEMORY.get("chat:" + firstId, "json"), [
    { role: "user", content: "First conversation" },
    { role: "assistant", content: "Test reply from N.E.P.T.U.N.E." }
  ]);
  assert.deepEqual(await env.MEMORY.get("chat:" + secondId, "json"), [
    { role: "user", content: "Second conversation" },
    { role: "assistant", content: "Test reply from N.E.P.T.U.N.E." }
  ]);
});

test("conversation IDs are validated", async () => {
  const token = await signIn();
  const response = await worker.fetch(request("/api/chat", {
    method: "POST", token, body: { message: "hello", conversationId: "not-a-uuid" }
  }), env);
  assert.equal(response.status, 400);
});

test("conversation history can be listed, read and deleted", async () => {
  const token = await signIn();
  const id = crypto.randomUUID();
  await env.MEMORY.put("chat:" + id, JSON.stringify([
    { role: "user", content: "Saved message" },
    { role: "assistant", content: "Saved reply" }
  ]));
  await env.MEMORY.put("chatmemory:" + id, "Older long-term summary.");
  await env.MEMORY.put("chatmeta:" + id, JSON.stringify({ updatedAt: new Date().toISOString() }));

  const list = await worker.fetch(request("/api/history", { token }), env);
  assert.equal(list.status, 200);
  assert.ok((await list.json()).conversations.some(item => item.id === id));

  const read = await worker.fetch(request("/api/history/" + id, { token }), env);
  assert.equal(read.status, 200);
  assert.equal((await read.json()).messages[0].content, "Saved message");

  const deleted = await worker.fetch(request("/api/history/" + id, { method: "DELETE", token }), env);
  assert.equal(deleted.status, 200);
  assert.equal(await env.MEMORY.get("chat:" + id), null);
  assert.equal(await env.MEMORY.get("chatmeta:" + id), null);
  assert.equal(await env.MEMORY.get("chatmemory:" + id), null);
});

test("oversized request bodies are rejected", async () => {
  const token = await signIn();
  const response = await worker.fetch(new Request("https://api.example/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + token,
      "Content-Length": "20001"
    },
    body: JSON.stringify({ message: "short", conversationId: crypto.randomUUID() })
  }), env);
  assert.equal(response.status, 413);
});

test("untrusted origins are rejected", async () => {
  const response = await worker.fetch(request("/"), env);
  // The request helper has no Origin header; this is the allowed no-origin case.
  assert.equal(response.status, 200);
  const denied = await worker.fetch(new Request("https://api.example/", {
    headers: { Origin: "https://not-our-site.example" }
  }), env);
  assert.equal(denied.status, 403);
});

test("CORS preflight permits clearing a conversation", async () => {
  const response = await worker.fetch(new Request("https://api.example/api/history/" + crypto.randomUUID(), {
    method: "OPTIONS",
    headers: {
      Origin: "https://jsh7-debug.github.io",
      "Access-Control-Request-Method": "DELETE"
    }
  }), env);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Access-Control-Allow-Methods") || "", /DELETE/);
  assert.match(response.headers.get("Access-Control-Allow-Methods") || "", /PATCH/);
});


test("chat requests include saved long-term conversation context", async () => {
  const token = await signIn();
  const id = crypto.randomUUID();
  await env.MEMORY.put("memory:owner", "The owner is building N.E.P.T.U.N.E and chose a navy interface.");
  await env.MEMORY.put("chat:" + id, JSON.stringify([
    { role: "user", content: "We chose navy." },
    { role: "assistant", content: "Yes, the interface is navy." }
  ]));
  let captured;
  env.AI.run = async (_model, options) => {
    captured = options.messages;
    return { response: "The navy interface." };
  };
  const response = await worker.fetch(request("/api/chat", {
    method: "POST", token, body: { message: "What colour did we choose?", conversationId: id }
  }), env);
  assert.equal(response.status, 200);
  assert.ok(captured.some(message => message.role === "system" && message.content.includes("The owner is building N.E.P.T.U.N.E")));
  assert.ok(captured.some(message => message.role === "user" && message.content === "What colour did we choose?"));
});

test("background intelligence memory saves summaries and filters sensitive profile facts", async () => {
  const token = await signIn();
  const id = crypto.randomUUID();
  await env.MEMORY.put("chat:" + id, JSON.stringify(Array.from({ length: 10 }, (_, index) => ({
    role: index % 2 ? "assistant" : "user",
    content: index % 2 ? "We agreed to keep the project free." : "N.E.P.T.U.N.E must remain free."
  }))));
  env.AI.run = async (_model, options) => {
    if (String(options.messages?.[0]?.content || "").includes("private long-term context")) {
      return { response: JSON.stringify({
        summary: "The owner wants N.E.P.T.U.N.E to remain free and is building it in stages.",
        facts: { interests: "AI development", medical: "Sensitive detail", personalDetails: "Should not be stored" }
      }) };
    }
    return { response: "Stage 2 context reply." };
  };
  const pending = [];
  const ctx = { waitUntil(promise) { pending.push(promise); } };
  const response = await worker.fetch(request("/api/chat", {
    method: "POST", token, body: { message: "Continue the project.", conversationId: id }
  }), env, ctx);
  assert.equal(response.status, 200);
  await Promise.all(pending);
  assert.match(await env.MEMORY.get("memory:owner"), /remain free/);
  const profile = await env.MEMORY.get("profile:owner", "json");
  assert.equal(profile.interests, "AI development");
  assert.equal(profile.medical, undefined);
  assert.equal(profile.personaldetails, undefined);
});


test("forgetting a saved profile item also clears its conversation summary", async () => {
  const token = await signIn();
  const id = crypto.randomUUID();
  await env.MEMORY.put("profile:owner", JSON.stringify({ interests: "Old preference", name: "Jack" }));
  await env.MEMORY.put("memory:owner", "Older summary containing a saved preference.");
  env.AI.run = async () => ({ response: "I have updated your memory." });
  const response = await worker.fetch(request("/api/chat", {
    method: "POST", token, body: { message: "Please forget interests.", conversationId: id }
  }), env);
  assert.equal(response.status, 200);
  const profile = await env.MEMORY.get("profile:owner", "json");
  assert.equal(profile.interests, undefined);
  assert.equal(profile.name, "Jack");
  assert.equal(await env.MEMORY.get("memory:owner"), null);
});


test("background memory work is skipped for short conversations", async () => {
  const token = await signIn();
  const pending = [];
  const ctx = { waitUntil(promise) { pending.push(promise); } };
  const response = await worker.fetch(request("/api/chat", {
    method: "POST", token,
    body: { message: "A short exchange.", conversationId: crypto.randomUUID() }
  }), env, ctx);
  assert.equal(response.status, 200);
  assert.equal(pending.length, 0);
});

test("sensitive latest messages are excluded from long-term memory prompts", async () => {
  const token = await signIn();
  const id = crypto.randomUUID();
  await env.MEMORY.put("chat:" + id, JSON.stringify(Array.from({ length: 10 }, (_, index) => ({
    role: index % 2 ? "assistant" : "user",
    content: "Ordinary project discussion."
  }))));
  let capturedPrompt;
  env.AI.run = async (_model, options) => {
    if (options.messages?.[0]?.content?.includes("private long-term context")) {
      capturedPrompt = JSON.parse(options.messages[1].content);
      return { response: JSON.stringify({ summary: "Project summary.", facts: {} }) };
    }
    return { response: "Understood." };
  };
  const pending = [];
  const ctx = { waitUntil(promise) { pending.push(promise); } };
  const response = await worker.fetch(request("/api/chat", {
    method: "POST", token,
    body: { message: "My medical diagnosis is private.", conversationId: id }
  }), env, ctx);
  assert.equal(response.status, 200);
  await Promise.all(pending);
  assert.equal(capturedPrompt.latestUserMessage, "");
});

test("owner shutdown pauses chat and restore resumes it", async () => {
  const token = await signIn();
  const id = crypto.randomUUID();
  const paused = await worker.fetch(request("/api/shutdown", { method: "POST", token }), env);
  assert.equal(paused.status, 200);
  const blocked = await worker.fetch(request("/api/chat", {
    method: "POST", token, body: { message: "Hello", conversationId: id }
  }), env);
  assert.equal(blocked.status, 503);
  const restored = await worker.fetch(request("/api/restore", { method: "POST", token }), env);
  assert.equal(restored.status, 200);
  const resumed = await worker.fetch(request("/api/chat", {
    method: "POST", token, body: { message: "Hello", conversationId: id }
  }), env);
  assert.equal(resumed.status, 200);
});


test("conversation titles can be renamed and appear in history", async () => {
  const token = await signIn();
  const id = crypto.randomUUID();
  await env.MEMORY.put("chat:" + id, JSON.stringify([
    { role: "user", content: "Original opening message" },
    { role: "assistant", content: "Reply" }
  ]));
  await env.MEMORY.put("chatmeta:" + id, JSON.stringify({ updatedAt: new Date().toISOString() }));
  const renamed = await worker.fetch(request("/api/history/" + id, {
    method: "PATCH", token, body: { title: "Project planning" }
  }), env);
  assert.equal(renamed.status, 200);
  assert.equal((await renamed.json()).title, "Project planning");
  const list = await worker.fetch(request("/api/history", { token }), env);
  const item = (await list.json()).conversations.find(conversation => conversation.id === id);
  assert.equal(item.title, "Project planning");
});

test("conversation rename rejects empty and oversized titles", async () => {
  const token = await signIn();
  const id = crypto.randomUUID();
  await env.MEMORY.put("chat:" + id, JSON.stringify([{ role: "user", content: "Hello" }]));
  const empty = await worker.fetch(request("/api/history/" + id, {
    method: "PATCH", token, body: { title: "   " }
  }), env);
  assert.equal(empty.status, 400);
  const oversized = await worker.fetch(request("/api/history/" + id, {
    method: "PATCH", token, body: { title: "x".repeat(61) }
  }), env);
  assert.equal(oversized.status, 400);
});


test("long-term memory refresh continues after the stored message window rolls over", async () => {
  const token = await signIn();
  const id = crypto.randomUUID();
  await env.MEMORY.put("chat:" + id, JSON.stringify(Array.from({ length: 40 }, (_, index) => ({
    role: index % 2 ? "assistant" : "user",
    content: "Older project discussion " + index
  }))));
  await env.MEMORY.put("chatmeta:" + id, JSON.stringify({ messageCount: 40, updatedAt: new Date().toISOString() }));
  env.AI.run = async (_model, options) => {
    if (options.messages?.[0]?.content?.includes("private long-term context")) {
      return { response: JSON.stringify({ summary: "Rolling summary refreshed.", facts: {} }) };
    }
    return { response: "Continuing the conversation." };
  };
  const pending = [];
  const ctx = { waitUntil(promise) { pending.push(promise); } };
  const response = await worker.fetch(request("/api/chat", {
    method: "POST", token,
    body: { message: "Continue.", conversationId: id }
  }), env, ctx);
  assert.equal(response.status, 200);
  assert.equal(pending.length, 1);
  await Promise.all(pending);
  assert.equal(await env.MEMORY.get("memory:owner"), "Rolling summary refreshed.");
  const meta = await env.MEMORY.get("chatmeta:" + id, "json");
  assert.equal(meta.messageCount, 42);
});

test("voice transcription is protected and returns recognised speech", async () => {
  const token = await signIn();
  const audio = new Uint8Array([1, 2, 3, 4]);
  env.AI.run = async (model, options) => {
    assert.equal(model, "@cf/openai/whisper-large-v3-turbo");
    assert.equal(options.language, "en");
    return { text: "Hello from voice input." };
  };
  const denied = await worker.fetch(new Request("https://api.example/api/transcribe", {
    method: "POST", headers: { "Content-Type": "audio/mp4" }, body: audio
  }), env);
  assert.equal(denied.status, 401);
  const response = await worker.fetch(new Request("https://api.example/api/transcribe", {
    method: "POST",
    headers: { "Content-Type": "audio/mp4", Authorization: "Bearer " + token },
    body: audio
  }), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).text, "Hello from voice input.");
});

test("a new conversation receives context from earlier saved conversations", async () => {
  const token = await signIn();
  const previousId = crypto.randomUUID();
  const currentId = crypto.randomUUID();
  await env.MEMORY.put("chat:" + previousId, JSON.stringify([
    { role: "user", content: "My long-term project is N.E.P.T.U.N.E." },
    { role: "assistant", content: "Yes, we are developing N.E.P.T.U.N.E." },
    { role: "user", content: "I want it to use a navy blue interface." },
    { role: "assistant", content: "The interface will stay navy blue." }
  ]));
  await env.MEMORY.put("chatmeta:" + previousId, JSON.stringify({ updatedAt: new Date().toISOString() }));
  let captured;
  env.AI.run = async (_model, options) => {
    captured = options.messages;
    return { response: "Your project is N.E.P.T.U.N.E." };
  };
  const response = await worker.fetch(request("/api/chat", {
    method: "POST", token,
    body: { message: "Do you remember my project?", conversationId: currentId }
  }), env);
  assert.equal(response.status, 200);
  assert.ok(captured.some(message => message.role === "system" && message.content.includes("My long-term project is N.E.P.T.U.N.E.")));
});
