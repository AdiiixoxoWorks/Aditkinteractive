// Constants (mirrored from app.js)
const GIFT_IMAGE = {
  "Rose": "/gifts/rose.webp", "TikTok": "/gifts/tiktok.webp", "Finger Heart": "/gifts/finger-heart.webp",
  "Rosa": "/gifts/rosa.webp", "Friendship Necklace": "/gifts/friendship-necklace.webp",
  "Perfume": "/gifts/perfume.webp", "Doughnut": "/gifts/doughnut.webp",
  "Paper Crane": "/gifts/paper-crane.webp", "Confetti": "/gifts/confetti.webp",
  "Hand Heart": "/gifts/hand-hearts.webp", "Money Gun": "/gifts/money-gun.webp",
  "Galaxy": "/gifts/galaxy.webp", "Lion": "/gifts/lion.webp",
  "TikTok Universe": "/gifts/tiktok-universe.webp",
};
const GIFT_EMOJI = {
  "Rose": "🌹", "TikTok": "🎵", "Finger Heart": "🫰", "Panda": "🐼", "Rosa": "🌷",
  "Gold Boxing Gloves": "🥊", "Friendship Necklace": "📿", "Perfume": "🌸", "Doughnut": "🍩",
  "Capybara": "🦫", "Paper Crane": "🕊️", "Confetti": "🎊", "Hand Heart": "🫶", "Money Gun": "💸",
  "Galaxy": "🌌", "Mermaid": "🧜‍♀️", "Leon the Kitten": "🐱", "Airplane": "✈️", "Planet": "🪐",
  "Diamond Flight": "💎", "Lion": "🦁", "TikTok Universe": "🌟",
};
const ENTITY_EMOJI = {
  zombie: "🧟", creeper: "💥", skeleton: "💀", spider: "🕷️", enderman: "🟣", witch: "🧙‍♀️",
  blaze: "🔥", ghast: "👻", wither: "💀", ender_dragon: "🐉", slime: "🟢", magma_cube: "🟥",
  phantom: "🦇", piglin: "🐷", piglin_brute: "🐗", hoglin: "🐗", zoglin: "🐗", zombified_piglin: "🐷",
  drowned: "🧟", husk: "🧟", stray: "💀", wither_skeleton: "💀", bogged: "💀", breeze: "🌬️",
  vex: "👻", vindicator: "⚔️", ravager: "🐂", pillager: "🏹", evoker: "🧙", illusioner: "🧙",
  shulker: "🟪", guardian: "🐟", elder_guardian: "🐟", warden: "👹", creaking: "🌲",
  cow: "🐄", pig: "🐷", sheep: "🐑", chicken: "🐔", rabbit: "🐰", horse: "🐴", wolf: "🐺",
  cat: "🐱", ocelot: "🐱", fox: "🦊", panda: "🐼", turtle: "🐢", frog: "🐸", axolotl: "🦎",
  allay: "🧚", villager: "👨‍🌾", iron_golem: "🤖", snow_golem: "⛄", copper_golem: "🤖",
  bee: "🐝", bat: "🦇", parrot: "🦜", camel: "🐪", goat: "🐐", llama: "🦙", trader_llama: "🦙",
  dolphin: "🐬", squid: "🦑", glow_squid: "✨", cod: "🐟", salmon: "🐟", tadpole: "🐸",
  sniffer: "🐽", happy_ghast: "👻", armadillo: "🦔",
};
// ENTITY_HAS_IMAGE is loaded dynamically? We'll fetch the list is too heavy. Instead, try image and fall back.
// We'll just attempt to load /entities/<id>.png and on error fall back to emoji.

const menu = document.getElementById("menu");
const status = document.getElementById("status");

function isGive(cmd) { return /\/give\b/.test(String(cmd || "")); }
function entityKey(cmd) {
  const c = String(cmd || "");
  if (c.includes("{random_threateningly}")) return null;
  if (c.includes("{random_monster}")) return null;
  if (isGive(c)) return null;
  const m = c.match(/(?:^|[\s/])summon\s+(\S+)/);
  if (!m) return null;
  return m[1].replace(/^.*:/, "");
}

function isRandomThreat(cmd) { return String(cmd || "").includes("{random_threateningly}"); }
function isRandomMonster(cmd) { return String(cmd || "").includes("{random_monster}"); }

function spawnLabel(cmd) {
  const c = String(cmd || "");
  if (c.includes("{random_threateningly}")) return "random mod mob";
  if (c.includes("{random_monster}")) return "random monster";
  if (isGive(c)) {
    const m = c.match(/minecraft:([a-z_]+)/);
    return m ? m[1].replace(/_/g, " ") : "give item";
  }
  const m = c.match(/(?:^|[\s/])summon\s+(\S+)/);
  if (!m) return "";
  return m[1].replace(/^.*:/, "");
}

function makeTile(gc) {
  const tile = document.createElement("div");
  tile.className = "tile";

  const gift = gc.gift === "*" || !gc.gift ? "Any gift" : gc.gift;
  const giftSrc = GIFT_IMAGE[gift];
  if (giftSrc) {
    const img = document.createElement("img");
    img.className = "gift";
    img.src = giftSrc;
    img.alt = gift;
    tile.append(img);
  } else {
    const e = document.createElement("div");
    e.className = "gift-emoji";
    e.textContent = GIFT_EMOJI[gift] || "🎁";
    tile.append(e);
  }

  const spawn = document.createElement("div");
  spawn.className = "spawn";
  const key = entityKey(gc.command);
  if (isRandomThreat(gc.command)) {
    spawn.innerHTML = '<span class="emoji">🎲</span>';
  } else if (isRandomMonster(gc.command)) {
    spawn.innerHTML = '<span class="emoji">🎲</span>';
  } else if (isGive(gc.command)) {
    spawn.innerHTML = '<span class="emoji">🎁</span>';
  } else if (!key) {
    spawn.innerHTML = '<span class="emoji">—</span>';
  } else {
    const img = document.createElement("img");
    img.src = `/entities/${key}.png`;
    img.alt = key;
    img.onerror = () => {
      // fall back to emoji
      spawn.innerHTML = `<span class="emoji">${ENTITY_EMOJI[key] || (key.includes("threateningly") ? "👹" : "👾")}</span>`;
    };
    spawn.append(img);
  }
  tile.append(spawn);

  const label = document.createElement("div");
  label.className = "label";
  const sl = (gc.label && String(gc.label).trim()) || spawnLabel(gc.command);
  label.textContent = sl || gift;
  tile.append(label);

  return tile;
}

const params = new URLSearchParams(location.search);
const forced = params.get("layout"); // "vertical" | "horizontal" | "grid"

function adapt(count) {
  menu.classList.remove("row", "col", "dense");
  if (forced === "vertical") { menu.classList.add("col"); return; }
  if (forced === "horizontal") { menu.classList.add("row"); return; }
  if (count <= 4) { menu.classList.add("row"); return; }
  if (count <= 8) { /* default grid */ return; }
  menu.classList.add("dense");
  // very many -> stack vertically to avoid horizontal overflow
  if (count > 12) menu.classList.add("col");
}

function render(state) {
  const cmds = state?.config?.giftCommands ?? [];
  menu.replaceChildren(...cmds.map(makeTile));
  adapt(cmds.length);
  status.textContent = cmds.length ? `${cmds.length} gift${cmds.length === 1 ? "" : "s"}` : "no gifts configured";
}

function connect() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(`${protocol}//${location.host}/ws?role=overlay`);
  socket.addEventListener("open", () => { status.textContent = "live"; });
  socket.addEventListener("message", (m) => {
    const payload = JSON.parse(m.data);
    if (payload.kind === "state") render(payload.state);
  });
  socket.addEventListener("close", () => { status.textContent = "offline"; setTimeout(connect, 1500); });
}

connect();
