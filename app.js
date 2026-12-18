
const STORAGE_KEY = "ultron_chat_v1";
const USER_ID_KEY = "ultron_user_id";

let USER_ID = localStorage.getItem(USER_ID_KEY);

if (!USER_ID) {
  USER_ID = crypto.randomUUID();
  localStorage.setItem(USER_ID_KEY, USER_ID);
}
const API_URL = "https://ultron-api-jsh7.jackshere2010.workers.dev";

const messagesEl = document.getElementById("messages");
const form = document.getElementById("chatForm");
const input = document.getElementById("messageInput");
const welcome = document.getElementById("welcome");

let history = [];
let busy = false;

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
    speaker.textContent = msg.role === "user" ? "YOU" : "ULTRON";

    const body = document.createElement("div");
    body.textContent = msg.content;

    item.append(speaker, body);
    messagesEl.appendChild(item);
  }

  welcome.hidden = history.length > 0;
}

async function sendToUltron(message) {
  const response = await fetch(API_URL + "/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message,
      userId: USER_ID,
      history: history.slice(0, -1)
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "AI connection failed.");
  }

  return data.reply;
}

form.addEventListener("submit", async function(event) {
  event.preventDefault();

  const message = input.value.trim();

  if (!message || busy) return;

  busy = true;
  input.disabled = true;

  addMessage("user", message);
  input.value = "";

  try {
    const answer = await sendToUltron(message);
    addMessage("assistant", answer);
  } catch (error) {
    addMessage(
      "assistant",
      error.message
    );
    console.error("ULTRON error:", error);
  } finally {
    busy = false;
    input.disabled = false;
    input.focus();
  }
});

document.getElementById("clearBtn").addEventListener("click", function() {
  history = [];
  localStorage.removeItem(STORAGE_KEY);
  messagesEl.replaceChildren();
  welcome.hidden = false;
});

renderSaved();

console.log("ULTRON AI successfully started.");

