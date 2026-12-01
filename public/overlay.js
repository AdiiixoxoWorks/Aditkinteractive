const alertBox = document.getElementById("alert");
const coinsBox = document.getElementById("coins");
const timerBox = document.getElementById("timer");
const topBox = document.getElementById("top");
const dot = document.getElementById("dot");
const conn = document.getElementById("conn");

const queue = [];
let busy = false;
let voiceReady = false;
let timerSeconds = 0;
let prevCoins = 0;
let prevLikes = 0;

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function renderTimer() {
  timerBox.textContent = formatTime(timerSeconds);
}

setInterval(() => {
  if (timerSeconds > 0) {
    timerSeconds -= 1;
    renderTimer();
  }
}, 1000);

function format(value) {
  return new Intl.NumberFormat().format(value);
}

function next() {
  const item = queue.shift();
  if (!item) {
    busy = false;
    alertBox.classList.remove("in");
    return;
  }

  busy = true;
  alertBox.style.setProperty("--accent", item.accent || "#fe2c55");
  alertBox.replaceChildren();

  if (item.avatar) {
    const image = document.createElement("img");
    image.src = item.avatar;
    image.alt = "";
    image.onerror = () => image.remove();
    alertBox.append(image);
  }

  const text = document.createElement("span");
  text.textContent = item.text;
  alertBox.append(text);

  requestAnimationFrame(() => alertBox.classList.add("in"));

  const duration = typeof item.durationMs === "number" ? item.durationMs : 4000;
  setTimeout(() => {
    alertBox.classList.remove("in");
    setTimeout(next, 380);
  }, duration);
}

function enqueue(item) {
  queue.push(item);
  if (queue.length > 8) queue.shift();
  if (!busy) next();
}

function speak(text) {
  if (!("speechSynthesis" in window) || !text) return;
  if (!voiceReady) {
    // Voices load asynchronously in Chromium; ask once so the first line is not silent.
    window.speechSynthesis.getVoices();
    voiceReady = true;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1.02;
  utterance.pitch = 1;
  window.speechSynthesis.speak(utterance);
}

function connect() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(`${protocol}//${location.host}/ws?role=overlay`);

  socket.addEventListener("open", () => {
    dot.classList.add("live");
    conn.textContent = "live";
  });

  socket.addEventListener("message", (message) => {
    const payload = JSON.parse(message.data);

    if (payload.kind === "alert") {
      enqueue(payload);
      return;
    }

    if (payload.kind === "tts") {
      speak(payload.text);
      return;
    }

    if (payload.kind === "state") {
      const state = payload.state;
      const newCoins = Number(state.totals.coins) || 0;
      const newLikes = Number(state.totals.likes) || 0;
      if (newCoins < prevCoins || newLikes < prevLikes) {
        // totals reset (or new session)
        timerSeconds = 0;
        prevCoins = newCoins;
        prevLikes = newLikes;
      } else {
        const dCoins = newCoins - prevCoins;
        const dLikes = newLikes - prevLikes;
        timerSeconds += dCoins * 15 - dLikes * 1;
        if (timerSeconds < 0) timerSeconds = 0;
        prevCoins = newCoins;
        prevLikes = newLikes;
      }
      coinsBox.textContent = format(newCoins);
      topBox.textContent = state.topGifters[0]?.user ?? "—";
      renderTimer();
      const live = state.source.connected || state.config.source.type === "demo";
      dot.classList.toggle("live", live);
      conn.textContent = state.source.connected ? "live" : state.config.source.type === "demo" ? "demo" : "offline";
    }
  });

  socket.addEventListener("close", () => {
    dot.classList.remove("live");
    conn.textContent = "offline";
    setTimeout(connect, 1500);
  });
}

connect();
