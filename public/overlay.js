const alertBox = document.getElementById("alert");
const coinsBox = document.getElementById("coins");
const topBox = document.getElementById("top");
const dot = document.getElementById("dot");
const conn = document.getElementById("conn");

const queue = [];
let busy = false;
let voiceReady = false;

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
      coinsBox.textContent = format(state.totals.coins);
      topBox.textContent = state.topGifters[0]?.user ?? "—";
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
