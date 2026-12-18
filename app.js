const STORAGE_KEY = "ultron_chat_v1";
const messagesEl = document.getElementById("messages");
const form = document.getElementById("chatForm");
const input = document.getElementById("messageInput");
const welcome = document.getElementById("welcome");

let history = [];
try { history = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { history = []; }

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-80))); }
  catch { /* Browser storage may be disabled or full. */ }
}
function addMessage(role, text, save = true) {
  const item = document.createElement("div");
  item.className = `message ${role}`;
  const speaker = document.createElement("span");
  speaker.className = "speaker";
  speaker.textContent = role === "user" ? "YOU" : "ULTRON · DEMO";
  const body = document.createElement("div");
  body.textContent = text;
  item.append(speaker, body);
  messagesEl.appendChild(item);
  if (save) {
    history.push({ role, content: text });
    persist();
  }
  welcome.hidden = history.length > 0;
  item.scrollIntoView({ behavior: "smooth", block: "end" });
}
function demoReply(text) {
  const lower = text.toLowerCase();
  if (lower.includes("personality")) return "Let's define my personality together: direct, analytical, curious and transparent. This is demo mode, so these replies are examples rather than generated AI responses.";
  if (lower.includes("plan") || lower.includes("develop")) return "Development roadmap: 1) connect a real model through a secure server, 2) add searchable long-term memory, 3) add voice, 4) build permission-based tools. This is a demo response; no live AI model is connected yet.";
  return "I'm the ULTRON interface prototype. I can save this conversation on this device, but live AI intelligence is not connected yet. Our next step is to add a secure server-side AI connection.";
}
function renderSaved() {
  for (const msg of history) {
    const item = document.createElement("div");
    item.className = `message ${msg.role}`;
    const speaker = document.createElement("span");
    speaker.className = "speaker";
    speaker.textContent = msg.role === "user" ? "YOU" : "ULTRON · DEMO";
    const body = document.createElement("div");
    body.textContent = msg.content;
    item.append(speaker, body);
    messagesEl.appendChild(item);
  }
  welcome.hidden = history.length > 0;
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addMessage("user", text);
  input.value = "";
  input.style.height = "auto";
  window.setTimeout(() => addMessage("assistant", demoReply(text)), 250);
});
input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 130)}px`;
});
document.getElementById("clearBtn").addEventListener("click", () => {
  if (!confirm("Clear ULTRON's saved conversation on this device?")) return;
  history = [];
  persist();
  messagesEl.replaceChildren();
  welcome.hidden = false;
});
document.querySelectorAll(".suggestion").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = button.dataset.prompt || "";
    input.focus();
    input.dispatchEvent(new Event("input"));
  });
});
renderSaved();
