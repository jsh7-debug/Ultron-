const STORAGE_KEY = "ultron_chat_v1";
const TOKEN_KEY = "ultron_session";
const API_URL = "https://ultron-api-jsh7.jackshere2010.workers.dev";

const messagesEl = document.getElementById("messages");
const form = document.getElementById("chatForm");
const input = document.getElementById("messageInput");
const welcome = document.getElementById("welcome");
const loginPanel = document.getElementById("loginPanel");
const loginForm = document.getElementById("loginForm");
const passwordInput = document.getElementById("passwordInput");
const loginError = document.getElementById("loginError");
const appShell = document.querySelector(".app-shell");

let history = [];
let busy = false;
let token = sessionStorage.getItem(TOKEN_KEY);

function setSignedIn(value) {
  appShell.classList.toggle("signed-out", !value);
  loginPanel.hidden = value;
  document.getElementById("clearBtn").disabled = !value;
}

function chatStorageKey() {
  return token ? STORAGE_KEY + "_" + token.split(".")[0] : null;
}

function addMessage(role, text) {
  const item = document.createElement("div");
  item.className = `message ${role}`;
  const speaker = document.createElement("span");
  speaker.className = "speaker";
  speaker.textContent = role === "user" ? "YOU" : "ULTRON";
  const body = document.createElement("div");
  body.textContent = text;
  item.append(speaker, body);
  messagesEl.appendChild(item);
  history.push({ role, content: text });
  try { const key = chatStorageKey(); if (key) localStorage.setItem(key, JSON.stringify(history.slice(-80))); } catch {}
  welcome.hidden = history.length > 0;
  item.scrollIntoView({ behavior: "smooth", block: "end" });
}

function renderSaved() {
  messagesEl.replaceChildren();
  try { const key = chatStorageKey(); history = key ? JSON.parse(localStorage.getItem(key) || "[]") : []; } catch { history = []; }
  if (!Array.isArray(history)) history = [];
  for (const msg of history) {
    if (!msg || !["user", "assistant"].includes(msg.role) || typeof msg.content !== "string") continue;
    const item = document.createElement("div");
    item.className = `message ${msg.role}`;
    const speaker = document.createElement("span");
    speaker.className = "speaker";
    speaker.textContent = msg.role === "user" ? "YOU" : "ULTRON";
    const body = document.createElement("div");
    body.textContent = msg.content;
    item.append(speaker, body);
    messagesEl.appendChild(item);
  }
  welcome.hidden = history.length > 0;
}

async function signIn(password) {
  const response = await fetch(API_URL + "/api/login", { cache: "no-store",
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Sign-in failed.");
  token = data.token;
  sessionStorage.setItem(TOKEN_KEY, token);
  history = [];
  messagesEl.replaceChildren();
  welcome.hidden = false;
  setSignedIn(true);
  passwordInput.value = "";
  loginError.textContent = "";
}

async function validateSession() {
  if (!token) { setSignedIn(false); return; }
  try {
    const response = await fetch(API_URL + "/api/session", { cache: "no-store",
      headers: { Authorization: "Bearer " + token }
    });
    if (!response.ok) throw new Error("Session expired");
    setSignedIn(true);
    renderSaved();
  } catch {
    token = null;
    sessionStorage.removeItem(TOKEN_KEY);
    history = [];
    messagesEl.replaceChildren();
    welcome.hidden = false;
    setSignedIn(false);
  }
}

function showThinking() {
  const indicator = document.createElement("div");
  indicator.className = "message assistant thinking";
  indicator.setAttribute("role", "status");
  indicator.setAttribute("aria-label", "ULTRON is thinking");
  const speaker = document.createElement("span");
  speaker.className = "speaker";
  speaker.textContent = "ULTRON";
  const dot = document.createElement("span");
  dot.className = "thinking-dot";
  dot.setAttribute("aria-hidden", "true");
  indicator.append(speaker, dot);
  messagesEl.appendChild(indicator);
  indicator.scrollIntoView({ behavior: "smooth", block: "end" });
  return indicator;
}

async function sendToUltron(message) {
  const response = await fetch(API_URL + "/api/chat", { cache: "no-store",
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ message })
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) {
      token = null;
      sessionStorage.removeItem(TOKEN_KEY);
      setSignedIn(false);
    }
    throw new Error(data.error || "AI connection failed.");
  }
  return data.reply;
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  loginError.textContent = "Signing in…";
  try { await signIn(passwordInput.value); }
  catch (error) { loginError.textContent = error.message; }
  finally { busy = false; }
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const message = input.value.trim();
  if (!message || busy || !token) return;
  busy = true;
  input.disabled = true;
  addMessage("user", message);
  input.value = "";
  const thinking = showThinking();
  try {
    const reply = await sendToUltron(message);
    thinking.remove();
    addMessage("assistant", reply);
  } catch (error) {
    thinking.remove();
    addMessage("assistant", error.message);
  } finally { busy = false; input.disabled = false; input.focus(); }
});

document.getElementById("clearBtn").addEventListener("click", () => {
  history = [];
  const key = chatStorageKey();
  if (key) localStorage.removeItem(key);
  messagesEl.replaceChildren();
  welcome.hidden = false;
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  const activeToken = token;
  try {
    if (activeToken) {
      await fetch(API_URL + "/api/logout", {
        method: "POST",
        cache: "no-store",
        headers: { Authorization: "Bearer " + activeToken }
      });
    }
  } catch {}
  token = null;
  sessionStorage.removeItem(TOKEN_KEY);
  history = [];
  messagesEl.replaceChildren();
  welcome.hidden = false;
  setSignedIn(false);
});

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    input.value = button.dataset.prompt || "";
    input.focus();
  });
});

validateSession();
console.log("ULTRON interface initialised.");
