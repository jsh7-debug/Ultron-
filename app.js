
const STORAGE_KEY = "ultron_chat_v1";

const messagesEl = document.getElementById("messages");
const form = document.getElementById("chatForm");
const input = document.getElementById("messageInput");
const welcome = document.getElementById("welcome");

let history = [];

function addMessage(role, text) {
  const item = document.createElement("div");
  item.className = `message ${role}`;

  const speaker = document.createElement("span");
  speaker.className = "speaker";
  speaker.textContent = role === "user" ? "YOU" : "ULTRON · DEMO";

  const body = document.createElement("div");
  body.textContent = text;

  item.append(speaker, body);
  messagesEl.appendChild(item);

  history.push({ role, content: text });

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(history.slice(-80))
    );
  } catch (error) {
    console.warn("ULTRON storage unavailable:", error);
  }

  welcome.hidden = history.length > 0;
  item.scrollIntoView({ behavior: "smooth", block: "end" });
}

function reply(text) {
  const lower = text.toLowerCase();

  if (lower.includes("hello") || lower.includes("hi")) {
    return "Hello. ULTRON systems online. How can I assist?";
  }

  if (lower.includes("name")) {
    return "I am ULTRON, your personal AI project.";
  }

  return "Message received. I am currently running in demo mode. My live AI connection is not installed yet.";
}

function renderSaved() {
  try {
    history = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );
  } catch {
    history = [];
  }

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

form.addEventListener("submit", function(event) {
  event.preventDefault();

  const message = input.value.trim();

  if (!message) return;

  addMessage("user", message);
  input.value = "";

  setTimeout(function() {
    addMessage("assistant", reply(message));
  }, 300);
});

document.getElementById("clearBtn").addEventListener("click", function() {
  history = [];
  localStorage.removeItem(STORAGE_KEY);
  messagesEl.replaceChildren();
  welcome.hidden = false;
});

renderSaved();

console.log("ULTRON successfully started.");
