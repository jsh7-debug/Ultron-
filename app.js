const STORAGE_KEY = "ultron_chat_v1";
const TOKEN_KEY = "ultron_session";
const CONVERSATION_KEY = "neptune_active_conversation";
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
let viewingHistory = false;
let shutdownActive = false;
let voiceOutputEnabled = false;
let recognition = null;
let listening = false;
let historyCursor = null;
let historyLoading = false;
let followOutput = true;
let token = sessionStorage.getItem(TOKEN_KEY);
let activeConversationId = sessionStorage.getItem(CONVERSATION_KEY) || null;
let viewingConversationId = null;

function setSignedIn(value) {
  appShell.classList.toggle("signed-out", !value);
  loginPanel.hidden = value;
  document.getElementById("clearBtn").disabled = !value;
  document.getElementById("historySelect").disabled = !value;
  input.disabled = !value;
  document.getElementById("sendBtn").disabled = !value;
  if (!value) {
    if (typeof window.jarvisStopVoice === "function") window.jarvisStopVoice("Signed out.");
    document.getElementById("newChatBtn").hidden = true;
    document.getElementById("shutdownBtn").hidden = true;
    document.getElementById("shutdownNotice").hidden = true;
    document.getElementById("renameChatBtn").hidden = true;
    document.getElementById("deleteChatBtn").hidden = true;
    document.getElementById("exportChatBtn").hidden = true;
  } else {
    document.getElementById("shutdownBtn").hidden = false;
    document.getElementById("newChatBtn").hidden = false;
    document.getElementById("renameChatBtn").hidden = false;
    document.getElementById("deleteChatBtn").hidden = false;
    document.getElementById("exportChatBtn").hidden = false;
  }
  input.disabled = !value || shutdownActive || viewingHistory;
  document.getElementById("sendBtn").disabled = !value || shutdownActive || viewingHistory;
  document.getElementById("voiceBtn").disabled = !value || shutdownActive || viewingHistory;
  if (value) resizeComposer();
}

function chatStorageKey() {
  return activeConversationId ? STORAGE_KEY + "_" + activeConversationId : null;
}

function isNearBottom() {
  return messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 120;
}

function scrollToLatest() {
  if (followOutput) messagesEl.scrollTop = messagesEl.scrollHeight;
}

function resizeComposer() {
  input.style.height = "auto";
  input.style.height = Math.max(42, Math.min(input.scrollHeight, 130)) + "px";
  input.style.overflowY = input.scrollHeight > 130 ? "auto" : "hidden";
}

const TEXT_SIZE_KEY = "neptune_text_size";
const DENSITY_KEY = "neptune_compact_mode";
function applyDisplayPreferences() {
  let savedSize = 14;
  try { savedSize = Number(localStorage.getItem(TEXT_SIZE_KEY)) || 14; } catch {}
  const size = [14, 16, 18].includes(savedSize) ? savedSize : 14;
  document.documentElement.style.setProperty("--message-size", size + "px");
  document.getElementById("textSizeBtn").textContent = "TEXT " + size;
  let compact = false;
  try { compact = localStorage.getItem(DENSITY_KEY) === "1"; } catch {}
  appShell.classList.toggle("compact-mode", compact);
  document.getElementById("densityBtn").textContent = compact ? "COMPACT ON" : "COMPACT OFF";
}
document.getElementById("textSizeBtn").addEventListener("click", () => {
  const current = Number(getComputedStyle(document.documentElement).getPropertyValue("--message-size").replace("px", "")) || 14;
  const next = current >= 18 ? 14 : current + 2;
  document.documentElement.style.setProperty("--message-size", next + "px");
  document.getElementById("textSizeBtn").textContent = "TEXT " + next;
  try { localStorage.setItem(TEXT_SIZE_KEY, String(next)); } catch {}
});
document.getElementById("densityBtn").addEventListener("click", () => {
  const compact = !appShell.classList.contains("compact-mode");
  appShell.classList.toggle("compact-mode", compact);
  document.getElementById("densityBtn").textContent = compact ? "COMPACT ON" : "COMPACT OFF";
  try { localStorage.setItem(DENSITY_KEY, compact ? "1" : "0"); } catch {}
});
applyDisplayPreferences();

input.addEventListener("input", resizeComposer);
resizeComposer();

messagesEl.addEventListener("scroll", () => {
  followOutput = isNearBottom();
}, { passive: true });

function addMessage(role, text) {
  const item = document.createElement("div");
  item.className = `message ${role}`;
  const speaker = document.createElement("span");
  speaker.className = "speaker";
  speaker.textContent = role === "user" ? "YOU" : "J.A.R.V.I.S.";
  const body = document.createElement("div");
  body.textContent = text;
  item.append(speaker, body);
  messagesEl.appendChild(item);
  history.push({ role, content: text });
  try { const key = chatStorageKey(); if (key) localStorage.setItem(key, JSON.stringify(history.slice(-80))); } catch {}
  welcome.hidden = history.length > 0;
  scrollToLatest();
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
    speaker.textContent = msg.role === "user" ? "YOU" : "J.A.R.V.I.S.";
    const body = document.createElement("div");
    body.textContent = msg.content;
    item.append(speaker, body);
    messagesEl.appendChild(item);
  }
  welcome.hidden = history.length > 0;
  followOutput = true;
  scrollToLatest();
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
  activeConversationId = crypto.randomUUID();
  viewingConversationId = null;
  sessionStorage.setItem(CONVERSATION_KEY, activeConversationId);
  messagesEl.replaceChildren();
  welcome.hidden = false;
  setSignedIn(true);
  document.getElementById("historySelect").value = "";
  viewingHistory = false;
  loadHistory();
  refreshSystemStatus();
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
    if (!activeConversationId) {
      activeConversationId = crypto.randomUUID();
      sessionStorage.setItem(CONVERSATION_KEY, activeConversationId);
    }
    setSignedIn(true);
    renderSaved();
    loadHistory();
    refreshSystemStatus();
  } catch {
    token = null;
    activeConversationId = null;
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(CONVERSATION_KEY);
    history = [];
    messagesEl.replaceChildren();
    welcome.hidden = false;
    setSignedIn(false);
  }
}


async function refreshSystemStatus() {
  if (!token) return;
  try {
    const response = await fetch(API_URL + "/api/system", { cache: "no-store", headers: { Authorization: "Bearer " + token } });
    if (!response.ok) return;
    const data = await response.json();
    shutdownActive = data.shutdown === true;
    if (shutdownActive && typeof window.jarvisStopVoice === "function") window.jarvisStopVoice("J.A.R.V.I.S. is paused.");
    const button = document.getElementById("shutdownBtn");
    button.textContent = shutdownActive ? "RESTORE J.A.R.V.I.S." : "SHUT DOWN";
    document.getElementById("shutdownNotice").hidden = !shutdownActive;
    input.disabled = shutdownActive || viewingHistory;
    document.getElementById("sendBtn").disabled = shutdownActive || viewingHistory;
    document.getElementById("voiceBtn").disabled = shutdownActive || viewingHistory;
  } catch {}
}


function chooseJarvisVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  // Prefer British voices with traditionally masculine voice names. Browser
  // voice metadata does not reliably expose gender, so keep an en-GB fallback.
  const masculineNames = /\b(daniel|arthur|oliver|george|james|thomas|william|edward|ryan|alex|jamie|alfie|harry|benjamin|charles|frederick|lewis|owen|theo|rishi|aaron|liam|noah|jack)\b/i;
  const british = voices.filter(voice => /^en-GB(?:\b|-)/i.test(voice.lang));
  if (!british.length) return null;

  british.sort((a, b) => {
    const score = voice =>
      (masculineNames.test(voice.name) ? 100 : 0) +
      (voice.localService ? 5 : 0) +
      (/enhanced|premium|natural/i.test(voice.name) ? 2 : 0);
    return score(b) - score(a) || a.name.localeCompare(b.name);
  });
  return british[0];
}

function createJarvisUtterance(text) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-GB";
  utterance.rate = 0.98;
  utterance.pitch = 0.92;
  const britishVoice = chooseJarvisVoice();
  if (britishVoice) utterance.voice = britishVoice;
  return utterance;
}

function speakReply(text) {
  if (!voiceOutputEnabled || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance !== "function") return;
  const synth = window.speechSynthesis;
  synth.cancel();
  synth.speak(createJarvisUtterance(text));
  if (synth.paused) synth.resume();
}

// Speak complete phrases as they arrive, rather than waiting for the whole reply.
// This keeps speech aligned with the on-screen streaming text without cutting words.
function createStreamingSpeaker() {
  let pending = "";
  let started = false;
  let completion = null;
  let lastUtterance = null;
  const synth = window.speechSynthesis;
  if (!voiceOutputEnabled || !synth || typeof SpeechSynthesisUtterance !== "function") {
    return { push() {}, finish() {} };
  }
  synth.cancel();
  const enqueue = phrase => {
    const clean = phrase.trim();
    if (!clean) return;
    const utterance = createJarvisUtterance(clean);
    if (completion) utterance.onend = completion;
    lastUtterance = utterance;
    synth.speak(utterance);
    started = true;
    if (synth.paused) synth.resume();
  };
  return {
    push(chunk) {
      pending += chunk;
      // Prefer sentence boundaries. If a long sentence is still arriving, speak
      // a word-safe phrase so audio starts before the visual stream has finished.
      let match;
      const sentenceBoundary = /[.!?;:](?:["')\]]*)\s+/;
      while ((match = sentenceBoundary.exec(pending))) {
        const end = match.index + match[0].length;
        enqueue(pending.slice(0, end));
        pending = pending.slice(end);
      }
      if (pending.length > 190) {
        const split = pending.lastIndexOf(" ", 170);
        if (split > 40) {
          enqueue(pending.slice(0, split));
          pending = pending.slice(split + 1);
        }
      }
    },
    finish(onDone) {
      completion = onDone || null;
      enqueue(pending);
      if (!pending.trim() && completion) {
        if (lastUtterance) lastUtterance.onend = completion;
        else completion();
      }
      pending = "";
      if (started && synth.paused) synth.resume();
    }
  };
}

function initialiseVoice() {
  const toggle = document.getElementById("voiceToggle");
  const mic = document.getElementById("voiceBtn");
  const status = document.getElementById("voiceStatus");
  const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
  let mediaRecorder = null;
  let mediaStream = null;
  let recordedChunks = [];
  let silenceCheck = null;
  let maxRecordingTimer = null;
  let audioContext = null;
  let analyser = null;
  let voiceConversationActive = false;
  let speechRecognitionFailed = false;
  let hasSpoken = false;
  let silenceStartedAt = 0;
  let noiseFloor = 0.008;
  let speechFrames = 0;
  const SILENCE_END_MS = 3000;
  const MAX_RECORDING_MS = 60000;

  window.jarvisStopVoice = (message = "Voice conversation stopped.") => {
    voiceConversationActive = false;
    try { recognition?.stop(); } catch {}
    recognition = null;
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.onstop = () => { recordedChunks = []; stopTracks(); };
      try { mediaRecorder.stop(); } catch { stopTracks(); }
    } else {
      stopTracks();
    }
    recordedChunks = [];
    voiceOutputEnabled = false;
    toggle.classList.remove("is-enabled");
    toggle.textContent = "VOICE OFF";
    window.speechSynthesis?.cancel();
    setVoiceState("idle", message);
  };

  window.jarvisContinueVoice = () => {
    if (!voiceConversationActive) return;
    if (busy) {
      setTimeout(window.jarvisContinueVoice, 250);
      return;
    }
    startRecording();
  };

  const setVoiceState = (state, message = "") => {
    mic.classList.toggle("is-listening", state === "listening");
    mic.classList.toggle("is-processing", state === "processing");
    mic.classList.toggle("voice-conversation-active", voiceConversationActive);
    mic.setAttribute("aria-pressed", voiceConversationActive ? "true" : "false");
    mic.setAttribute("aria-label", state === "listening" ? "Listening to you" : state === "processing" ? "Processing voice message" : "Start voice conversation");
    mic.title = state === "listening" ? "Listening — automatically detects when you finish" : state === "processing" ? "Processing…" : "Start voice conversation";
    mic.disabled = !token || shutdownActive || viewingHistory || state === "processing";
    if (status) status.textContent = message;
  };

  const stopTracks = () => {
    if (silenceCheck) clearInterval(silenceCheck);
    if (maxRecordingTimer) clearTimeout(maxRecordingTimer);
    silenceCheck = null;
    maxRecordingTimer = null;
    try { if (audioContext && audioContext.state !== "closed") audioContext.close(); } catch {}
    audioContext = null;
    analyser = null;
    for (const track of mediaStream?.getTracks?.() || []) track.stop();
    mediaStream = null;
  };

  const stopRecording = () => {
    if (silenceCheck) clearInterval(silenceCheck);
    silenceCheck = null;
    if (maxRecordingTimer) clearTimeout(maxRecordingTimer);
    maxRecordingTimer = null;
    if (mediaRecorder && mediaRecorder.state === "recording") mediaRecorder.stop();
  };

  const transcribeBlob = async blob => {
    setVoiceState("processing", "Processing your message…");
    if (!blob.size) {
      setVoiceState("idle", "I didn't catch that. Please try again.");
      if (voiceConversationActive) setTimeout(window.jarvisContinueVoice, 500);
      return;
    }
    try {
      const response = await fetch(API_URL + "/api/transcribe", {
        method: "POST",
        cache: "no-store",
        headers: { Authorization: "Bearer " + token, "Content-Type": blob.type || "application/octet-stream" },
        body: blob
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Voice transcription failed.");
      if (!data.text?.trim()) {
        setVoiceState("idle", "I didn't catch that. Please try again.");
        if (voiceConversationActive) setTimeout(window.jarvisContinueVoice, 500);
        return;
      }
      if (voiceConversationActive) {
        input.value = data.text.trim();
        form.requestSubmit();
      } else {
        input.value = (input.value.trim() ? input.value.trim() + " " : "") + data.text.trim();
        input.focus();
        resizeComposer();
        setVoiceState("idle", "Voice added. Press send when you're ready.");
      }
    } catch (error) {
      setVoiceState("idle", error.message || "Voice transcription failed.");
      if (voiceConversationActive) setTimeout(window.jarvisContinueVoice, 1000);
    }
  };

  const startRecording = async () => {
    if (!voiceConversationActive || busy || mediaRecorder?.state === "recording") return;
    // Prefer live browser speech recognition so the user's words appear while speaking.
    // The three-second quiet timer submits the final transcript automatically.
    if (SpeechRecognitionAPI && !speechRecognitionFailed && !mediaRecorder?.state) {
      try {
        const live = new SpeechRecognitionAPI();
        let finalText = "";
        let submitted = false;
        let quietTimer = null;
        live.lang = "en-GB";
        live.continuous = true;
        live.interimResults = true;
        live.maxAlternatives = 1;
        live.onstart = () => setVoiceState("listening", "Listening — your words will appear here…");
        live.onresult = event => {
          let interim = "";
          for (let index = event.resultIndex; index < event.results.length; index++) {
            const result = event.results[index];
            const phrase = result?.[0]?.transcript || "";
            if (result.isFinal) finalText += phrase;
            else interim += phrase;
          }
          const visible = (finalText + interim).trim();
          if (visible) {
            input.value = visible;
            resizeComposer();
            scrollToLatest();
            setVoiceState("listening", "Listening…");
            if (quietTimer) clearTimeout(quietTimer);
            quietTimer = setTimeout(() => {
              if (submitted || !voiceConversationActive) return;
              submitted = true;
              try { live.stop(); } catch {}
              input.value = (finalText || visible).trim();
              if (input.value) form.requestSubmit();
            }, SILENCE_END_MS);
          }
        };
        live.onerror = event => {
          if (quietTimer) clearTimeout(quietTimer);
          if (!voiceConversationActive || busy) return;
          // Safari/iOS can report "not-allowed" from its Web Speech service even
          // when the website's microphone permission is enabled. Do not treat
          // that as a definitive device-permission denial: switch to getUserMedia
          // and let the actual microphone API confirm access.
          speechRecognitionFailed = true;
          try { live.stop(); } catch {}
          if (recognition === live) recognition = null;
          setVoiceState("processing", "Opening microphone…");
          setTimeout(startRecording, 150);
        };
        live.onend = () => {
          if (quietTimer) clearTimeout(quietTimer);
          if (!submitted && finalText.trim() && voiceConversationActive && !busy) {
            submitted = true;
            input.value = finalText.trim();
            form.requestSubmit();
          } else if (!submitted && voiceConversationActive && !busy && !speechRecognitionFailed) {
            // Do not race the fallback scheduled by onerror. Safari may fire
            // both error and end for the same failed recognition session.
            setTimeout(window.jarvisContinueVoice, 350);
          }
        };
        recognition = live;
        live.start();
        return;
      } catch {
        recognition = null;
      }
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      if (SpeechRecognitionAPI) {
        try {
          const recognition = new SpeechRecognitionAPI();
          recognition.lang = "en-GB";
          recognition.continuous = false;
          recognition.interimResults = false;
          recognition.onstart = () => setVoiceState("listening", "Listening…");
          recognition.onresult = event => {
            const transcript = event.results?.[0]?.[0]?.transcript;
            if (transcript && voiceConversationActive) {
              input.value = transcript;
              form.requestSubmit();
            }
          };
          recognition.onerror = () => {
            setVoiceState("idle", "Speech recognition failed. Please try again.");
            if (voiceConversationActive) setTimeout(window.jarvisContinueVoice, 1000);
          };
          recognition.onend = () => {
            if (voiceConversationActive && !busy) setTimeout(window.jarvisContinueVoice, 400);
          };
          recognition.start();
          return;
        } catch {}
      }
      voiceConversationActive = false;
      setVoiceState("idle", "This browser cannot access voice recording. Check microphone permissions.");
      return;
    }

    try {
      setVoiceState("processing", "Opening microphone…");
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      const candidates = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
      const mimeType = candidates.find(type => MediaRecorder.isTypeSupported?.(type));
      mediaRecorder = mimeType ? new MediaRecorder(mediaStream, { mimeType }) : new MediaRecorder(mediaStream);
      recordedChunks = [];
      hasSpoken = false;
      silenceStartedAt = 0;
      noiseFloor = 0.008;
      speechFrames = 0;
      mediaRecorder.ondataavailable = event => {
        if (event.data?.size) recordedChunks.push(event.data);
      };
      mediaRecorder.onerror = () => {
        stopTracks();
        setVoiceState("idle", "The recording failed. Please try again.");
        if (voiceConversationActive) setTimeout(window.jarvisContinueVoice, 800);
      };
      mediaRecorder.onstop = async () => {
        const blob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || "audio/mp4" });
        stopTracks();
        await transcribeBlob(blob);
      };
      mediaRecorder.start(250);

      const AudioContextAPI = window.AudioContext || window.webkitAudioContext;
      if (AudioContextAPI) {
        audioContext = new AudioContextAPI();
        const source = audioContext.createMediaStreamSource(mediaStream);
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        const samples = new Uint8Array(analyser.fftSize);
        silenceCheck = setInterval(() => {
          if (!analyser || mediaRecorder?.state !== "recording") return;
          analyser.getByteTimeDomainData(samples);
          let sum = 0;
          for (let i = 0; i < samples.length; i++) {
            const value = (samples[i] - 128) / 128;
            sum += value * value;
          }
          const rms = Math.sqrt(sum / samples.length);
          // Adapt to steady room noise and require sustained speech-level audio.
          if (!hasSpoken) {
            noiseFloor = noiseFloor * 0.92 + rms * 0.08;
            const speechThreshold = Math.max(0.035, noiseFloor * 3.2);
            speechFrames = rms > speechThreshold ? speechFrames + 1 : 0;
            if (speechFrames >= 3) {
              hasSpoken = true;
              silenceStartedAt = 0;
              setVoiceState("listening", "I'm listening…");
            }
          } else if (rms > Math.max(0.035, noiseFloor * 2.2)) {
            silenceStartedAt = 0;
            setVoiceState("listening", "I'm listening…");
          } else {
            if (!silenceStartedAt) silenceStartedAt = Date.now();
            setVoiceState("listening", "Listening…");
            if (Date.now() - silenceStartedAt >= SILENCE_END_MS) stopRecording();
          }
        }, 200);
        try { await audioContext.resume(); } catch {}
      } else {
        // Safe fallback: stop after a quiet period cannot be measured on this browser.
        setVoiceState("listening", "Listening…");
      }
      setVoiceState("listening", "Listening…");
      maxRecordingTimer = setTimeout(stopRecording, MAX_RECORDING_MS);
    } catch (error) {
      stopTracks();
      voiceConversationActive = false;
      toggle.classList.remove("is-enabled");
      toggle.textContent = "VOICE OFF";
      setVoiceState("idle", error.name === "NotAllowedError" || error.name === "PermissionDeniedError"
        ? "Microphone access was blocked. In iPhone Settings, allow microphone access for Safari, then reload this page."
        : "Couldn't open the microphone. Check Safari's microphone permission and try again.");
    }
  };

  toggle.addEventListener("click", () => {
    if (!("speechSynthesis" in window)) return;
    voiceOutputEnabled = !voiceOutputEnabled;
    toggle.classList.toggle("is-enabled", voiceOutputEnabled);
    toggle.textContent = voiceOutputEnabled ? "VOICE ON" : "VOICE OFF";
    if (voiceOutputEnabled) {
      const unlock = createJarvisUtterance("Voice enabled.");
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(unlock);
      window.speechSynthesis.resume();
    } else {
      voiceConversationActive = false;
      try { recognition?.stop(); } catch {}
      recognition = null;
      stopRecording();
      window.speechSynthesis.cancel();
      setVoiceState("idle", "Voice conversation stopped.");
    }
  });

  mic.addEventListener("click", () => {
    if (shutdownActive || viewingHistory || !token || busy) return;
    if (voiceConversationActive) {
      voiceConversationActive = false;
      try { recognition?.stop(); } catch {}
      recognition = null;
      stopRecording();
      setVoiceState("idle", "Voice conversation stopped.");
      return;
    }
    voiceConversationActive = true;
    voiceOutputEnabled = true;
    toggle.classList.add("is-enabled");
    toggle.textContent = "VOICE ON";
    window.speechSynthesis?.cancel();
    startRecording();
  });
}

async function loadHistory(cursor = null, append = false) {
  const select = document.getElementById("historySelect");
  if (!token || historyLoading) return;
  historyLoading = true;
  try {
    const endpoint = API_URL + "/api/history" + (cursor ? "?cursor=" + encodeURIComponent(cursor) : "");
    const response = await fetch(endpoint, {
      cache: "no-store", headers: { Authorization: "Bearer " + token }
    });
    if (!response.ok) return;
    const data = await response.json();
    if (!append) select.replaceChildren(new Option("HISTORY", ""));
    else {
      const moreOption = [...select.options].find(option => option.value === "__more__");
      if (moreOption) moreOption.remove();
    }
    for (const conversation of data.conversations || []) {
      const date = conversation.updatedAt ? new Date(conversation.updatedAt).toLocaleDateString("en-GB") + " · " : "";
      if (![...select.options].some(option => option.value === conversation.id)) select.add(new Option(date + conversation.title, conversation.id));
    }
    historyCursor = data.cursor || null;
    if (historyCursor) select.add(new Option("LOAD MORE…", "__more__"));
    select.value = "";
  } catch {} finally { historyLoading = false; }
}

async function openHistory(id) {
  if (!id || !token) return;
  try {
    const response = await fetch(API_URL + "/api/history/" + encodeURIComponent(id), {
      cache: "no-store", headers: { Authorization: "Bearer " + token }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to open conversation.");
    viewingHistory = true;
    viewingConversationId = id;
    setSignedIn(true);
    messagesEl.replaceChildren();
    for (const msg of data.messages || []) {
      if (!msg || !["user", "assistant"].includes(msg.role) || typeof msg.content !== "string") continue;
      const item = document.createElement("div");
      item.className = "message " + msg.role;
      const speaker = document.createElement("span");
      speaker.className = "speaker";
      speaker.textContent = msg.role === "user" ? "YOU" : "J.A.R.V.I.S.";
      const body = document.createElement("div");
      body.textContent = msg.content;
      item.append(speaker, body);
      messagesEl.appendChild(item);
    }
    welcome.hidden = true;
    followOutput = true;
    scrollToLatest();
    input.disabled = true;
    document.getElementById("sendBtn").disabled = true;
    document.getElementById("newChatBtn").hidden = false;
  } catch (error) {
    alert(error.message);
    document.getElementById("historySelect").value = "";
  }
}

function showThinking() {
  const indicator = document.createElement("div");
  indicator.className = "message assistant thinking";
  indicator.setAttribute("role", "status");
  indicator.setAttribute("aria-label", "J.A.R.V.I.S. is thinking");
  const speaker = document.createElement("span");
  speaker.className = "speaker";
  speaker.textContent = "J.A.R.V.I.S.";
  const dot = document.createElement("span");
  dot.className = "thinking-dot";
  dot.setAttribute("aria-hidden", "true");
  indicator.append(speaker, dot);
  messagesEl.appendChild(indicator);
  scrollToLatest();
  return indicator;
}

async function sendToJarvis(message, onText) {
  const response = await fetch(API_URL + "/api/chat", {
    cache: "no-store",
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ message, conversationId: activeConversationId })
  });
  if (!response.ok) {
    let messageText = "AI connection failed.";
    try { messageText = (await response.json()).error || messageText; } catch {}
    if (response.status === 401) {
      token = null;
      activeConversationId = null;
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(CONVERSATION_KEY);
      setSignedIn(false);
    }
    throw new Error(messageText);
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let reply = "";
  const reveal = async text => {
    // Let the model's stream control the pace; avoid adding artificial per-character delays.
    if (!text) return;
    reply += text;
    onText(text);
    scrollToLatest();
  };
  const parsePayload = async payload => {
    const value = payload.trim();
    if (!value || value === "[DONE]") return;
    try {
      const parsed = JSON.parse(value);
      if (typeof parsed.response === "string") await reveal(parsed.response);
      else if (typeof parsed.reply === "string") await reveal(parsed.reply);
      else if (typeof parsed.result?.response === "string") await reveal(parsed.result.response);
    } catch {
      // Ignore non-JSON SSE comments/metadata; raw text is handled by fallback.
    }
  };

  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    const data = await response.json();
    const complete = typeof data.reply === "string" ? data.reply : data.response;
    if (typeof complete !== "string") throw new Error(data.error || "J.A.R.V.I.S. returned an invalid response.");
    await reveal(complete);
  } else {
    if (!response.body) throw new Error("Streaming is not supported by this browser.");
    const reader = response.body.getReader();
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (line.startsWith("data:")) await parsePayload(line.slice(5));
        else if (line.startsWith("{")) await parsePayload(line);
      }
      if (done) break;
    }
    if (buffer.trim()) {
      const last = buffer.trim();
      if (last.startsWith("data:")) await parsePayload(last.slice(5));
      else if (last.startsWith("{")) await parsePayload(last);
      else if (!reply) await reveal(last);
    }
    // If the stream is valid JSON containing the full reply rather than SSE chunks.
    if (!reply && buffer.trim().startsWith("{")) await parsePayload(buffer.trim());
  }

  if (!reply) throw new Error("J.A.R.V.I.S. returned an empty response. Please try again.");
  return reply;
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
  if (!message || busy || !token || viewingHistory || shutdownActive) return;
  busy = true;
  input.disabled = true;
  document.getElementById("newChatBtn").disabled = true;
  document.getElementById("historySelect").disabled = true;
  addMessage("user", message);
  input.value = "";
  resizeComposer();
  const thinking = showThinking();
  let assistantBody = null;
  const streamingSpeaker = createStreamingSpeaker();
  try {
    const reply = await sendToJarvis(message, chunk => {
      streamingSpeaker.push(chunk);
      if (!assistantBody) {
        thinking.classList.remove("thinking");
        const speaker = thinking.querySelector(".speaker");
        if (speaker) speaker.textContent = "J.A.R.V.I.S.";
        assistantBody = document.createElement("div");
        thinking.appendChild(assistantBody);
      }
      assistantBody.textContent += chunk;
    });
    if (!assistantBody) {
      thinking.remove();
      addMessage("assistant", reply);
    } else {
      history.push({ role: "assistant", content: reply });
      try { const key = chatStorageKey(); if (key) localStorage.setItem(key, JSON.stringify(history.slice(-80))); } catch {}
      welcome.hidden = history.length > 0;
    }
    streamingSpeaker.finish(() => { if (window.jarvisContinueVoice) window.jarvisContinueVoice(); });
    loadHistory();
  } catch (error) {
    thinking.remove();
    addMessage("assistant", error.message);
  } finally {
    busy = false;
    document.getElementById("newChatBtn").disabled = false;
    document.getElementById("historySelect").disabled = !token;
    input.disabled = !token || shutdownActive || viewingHistory;
    document.getElementById("sendBtn").disabled = !token || shutdownActive || viewingHistory;
    document.getElementById("voiceBtn").disabled = !token || shutdownActive || viewingHistory;
  }
});


document.getElementById("shutdownBtn").addEventListener("click", async () => {
  if (!token || busy) return;
  const action = shutdownActive ? "restore" : "shutdown";
  const prompt = shutdownActive
    ? "Restore J.A.R.V.I.S. and allow chat responses again?"
    : "Emergency shutdown will pause J.A.R.V.I.S.'s AI chat until you restore it. Continue?";
  if (!confirm(prompt)) return;
  const button = document.getElementById("shutdownBtn");
  button.disabled = true;
  try {
    const response = await fetch(API_URL + "/api/" + action, {
      method: "POST", cache: "no-store",
      headers: { Authorization: "Bearer " + token }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to change system state.");
    shutdownActive = data.shutdown === true;
    if (shutdownActive && typeof window.jarvisStopVoice === "function") window.jarvisStopVoice("J.A.R.V.I.S. is paused.");
    button.textContent = shutdownActive ? "RESTORE J.A.R.V.I.S." : "SHUT DOWN";
    document.getElementById("shutdownNotice").hidden = !shutdownActive;
    input.disabled = shutdownActive || viewingHistory;
    document.getElementById("sendBtn").disabled = shutdownActive || viewingHistory;
    document.getElementById("voiceBtn").disabled = shutdownActive || viewingHistory;
  } catch (error) {
    alert(error.message);
  } finally { button.disabled = false; }
});

document.getElementById("newChatBtn").addEventListener("click", () => {
  if (busy) return;
  viewingHistory = false;
  viewingConversationId = null;
  setSignedIn(true);
  activeConversationId = crypto.randomUUID();
  sessionStorage.setItem(CONVERSATION_KEY, activeConversationId);
  history = [];
  messagesEl.replaceChildren();
  welcome.hidden = false;
  document.getElementById("historySelect").value = "";
  input.disabled = shutdownActive;
  document.getElementById("sendBtn").disabled = shutdownActive;
  followOutput = true;
  scrollToLatest();
  input.focus();
});

document.getElementById("historySelect").addEventListener("change", event => {
  if (event.target.value === "__more__") loadHistory(historyCursor, true);
  else if (event.target.value) openHistory(event.target.value);
  else if (viewingHistory) document.getElementById("newChatBtn").click();
});

document.getElementById("clearBtn").addEventListener("click", async () => {
  if (viewingHistory || busy || !token || !activeConversationId) return;
  const conversationId = activeConversationId;
  const button = document.getElementById("clearBtn");
  button.disabled = true;
  try {
    const response = await fetch(API_URL + "/api/history/" + encodeURIComponent(conversationId), {
      method: "DELETE", cache: "no-store",
      headers: { Authorization: "Bearer " + token }
    });
    if (!response.ok) throw new Error("Unable to clear this conversation from server history.");
    const key = chatStorageKey();
    if (key) localStorage.removeItem(key);
    history = [];
    messagesEl.replaceChildren();
    welcome.hidden = false;
    loadHistory();
  } catch (error) {
    loginError.textContent = error.message;
  } finally {
    button.disabled = !token;
  }
});


document.getElementById("renameChatBtn").addEventListener("click", async () => {
  if (!token || busy) return;
  const conversationId = viewingHistory ? viewingConversationId : activeConversationId;
  if (!conversationId) return;
  const current = [...document.getElementById("historySelect").options].find(option => option.value === conversationId);
  const title = prompt("Enter a name for this conversation (maximum 60 characters):", current?.text.replace(/^.*? · /, "") || "");
  if (title === null) return;
  try {
    const response = await fetch(API_URL + "/api/history/" + encodeURIComponent(conversationId), {
      method: "PATCH", cache: "no-store",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ title })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to rename conversation.");
    await loadHistory();
    const option = [...document.getElementById("historySelect").options].find(item => item.value === conversationId);
    if (option) option.textContent = data.title;
    if (viewingHistory) document.getElementById("historySelect").value = conversationId;
  } catch (error) {
    alert(error.message);
  }
});

document.getElementById("deleteChatBtn").addEventListener("click", async () => {
  if (!token || busy) return;
  const conversationId = viewingHistory ? viewingConversationId : activeConversationId;
  if (!conversationId) return;
  if (!confirm("Permanently delete this conversation and its saved summary?")) return;
  try {
    const response = await fetch(API_URL + "/api/history/" + encodeURIComponent(conversationId), {
      method: "DELETE", cache: "no-store",
      headers: { Authorization: "Bearer " + token }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to delete conversation.");
    if (viewingHistory) {
      document.getElementById("newChatBtn").click();
    } else {
      const key = chatStorageKey();
      if (key) localStorage.removeItem(key);
      history = [];
      messagesEl.replaceChildren();
      welcome.hidden = false;
    }
    await loadHistory();
  } catch (error) {
    alert(error.message);
  }
});

document.getElementById("copyLastBtn").addEventListener("click", async () => {
  const replies = [...messagesEl.querySelectorAll(".message.assistant")];
  const latest = replies[replies.length - 1];
  const body = latest && [...latest.children].find(child => !child.classList.contains("speaker"));
  const value = body?.textContent?.trim();
  if (!value) {
    alert("There is no assistant reply to copy yet.");
    return;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      const temporary = document.createElement("textarea");
      temporary.value = value;
      temporary.style.position = "fixed";
      temporary.style.opacity = "0";
      document.body.appendChild(temporary);
      temporary.select();
      const copied = document.execCommand("copy");
      temporary.remove();
      if (!copied) throw new Error("Copy is not available in this browser.");
    }
    const button = document.getElementById("copyLastBtn");
    button.textContent = "COPIED";
    setTimeout(() => { button.textContent = "COPY LAST"; }, 1400);
  } catch {
    alert("Unable to copy this reply in the current browser.");
  }
});

document.getElementById("exportChatBtn").addEventListener("click", () => {
  const rows = [...messagesEl.querySelectorAll(".message")].map(item => {
    const speaker = item.querySelector(".speaker")?.textContent || "MESSAGE";
    const body = [...item.children].find(child => !child.classList.contains("speaker"));
    return speaker + "\\n" + (body?.textContent || "") + "\\n";
  });
  if (!rows.length) {
    alert("There are no messages to export yet.");
    return;
  }
  const blob = new Blob(["J.A.R.V.I.S. conversation\\n\\n" + rows.join("\\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "jarvis-conversation-" + new Date().toISOString().slice(0, 10) + ".txt";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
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
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (recognition && listening) recognition.stop();
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(CONVERSATION_KEY);
  activeConversationId = null;
  viewingConversationId = null;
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

initialiseVoice();
validateSession();
console.log("J.A.R.V.I.S. interface initialised.");


// Accessible slide-out navigation menu.
(() => {
  const toggle = document.getElementById("menuToggle");
  const menu = document.getElementById("sideMenu");
  const close = document.getElementById("menuClose");
  const backdrop = document.getElementById("menuBackdrop");
  if (!toggle || !menu || !close || !backdrop) return;
  const setOpen = open => {
    menu.classList.toggle("is-open", open);
    backdrop.hidden = !open;
    document.body.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-hidden", String(!open));
    if (open) close.focus();
    else toggle.focus();
  };
  toggle.addEventListener("click", () => setOpen(!menu.classList.contains("is-open")));
  close.addEventListener("click", () => setOpen(false));
  backdrop.addEventListener("click", () => setOpen(false));
  menu.addEventListener("click", event => {
    if (event.target.closest("button") && !event.target.closest("#menuClose")) setOpen(false);
  });
  document.getElementById("historySelect")?.addEventListener("change", () => setOpen(false));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.classList.contains("is-open")) setOpen(false);
  });
})();
