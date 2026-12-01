const $ = (selector) => document.querySelector(selector);

let state = null;
let editingJson = false;
let giftCmdDraft = null;

const MONSTERS_BASE = [
  "blaze","bogged","breeze","cave_spider","creaking","creeper","drowned","elder_guardian","enderman","endermite","evocation_illager","ghast","guardian","hoglin","husk","magma_cube","phantom","piglin","piglin_brute","pillager","ravager","shulker","silverfish","skeleton","slime","spider","stray","vex","vindicator","warden","witch","wither_skeleton","zoglin","zombie","zombie_pigman","zombie_villager",
];
const THREATENINGLY = [
  "threateningly_mobs:abyss_fang","threateningly_mobs:armor_of_desert","threateningly_mobs:basalt_wyvern","threateningly_mobs:beast_horseshoe_crab","threateningly_mobs:blastrock","threateningly_mobs:cannon_crab","threateningly_mobs:castylosaurus","threateningly_mobs:cave_hunter","threateningly_mobs:copas","threateningly_mobs:corrupted_heroic_soul","threateningly_mobs:devourer","threateningly_mobs:dracoscorpius","threateningly_mobs:dungeon_guardian","threateningly_mobs:earthdrill","threateningly_mobs:earthloong","threateningly_mobs:elite_zombie_warrior","threateningly_mobs:executioner","threateningly_mobs:ferox_deathworm","threateningly_mobs:ferox_iceworm","threateningly_mobs:fire_lizard","threateningly_mobs:flamehorn","threateningly_mobs:flamelarva","threateningly_mobs:flamestorm","threateningly_mobs:forest_drake","threateningly_mobs:hydra","threateningly_mobs:ice_broodmother","threateningly_mobs:ice_weaver","threateningly_mobs:inferno","threateningly_mobs:lich","threateningly_mobs:lindworm","threateningly_mobs:mega_aphid","threateningly_mobs:megablastrock","threateningly_mobs:moon_priest","threateningly_mobs:nibbler","threateningly_mobs:plague_bird","threateningly_mobs:red_triplefish","threateningly_mobs:regalhart","threateningly_mobs:riptooth","threateningly_mobs:rock_cannon","threateningly_mobs:sandworm","threateningly_mobs:scorch_golem","threateningly_mobs:shadow_spider","threateningly_mobs:skeleton_predator","threateningly_mobs:solscarab_maximus","threateningly_mobs:steelboar","threateningly_mobs:terradragon","threateningly_mobs:tide_specter","threateningly_mobs:titan_rabbit","threateningly_mobs:undead_paladin",
];
const MONSTERS = [...MONSTERS_BASE];
const BOSSES = ["ender_dragon","wither"];
const FRIENDLY = [
  "allay","armadillo","axolotl","bat","camel","cat","chicken","cow","donkey","fox","frog","happy_ghast","horse","llama","mooshroom","mule","ocelot","panda","parrot","pig","rabbit","sheep","skeleton_horse","sniffer","strider","trader_llama","turtle","villager","wandering_trader","wolf","zombie_horse",
  "cod","dolphin","glow_squid","nautilus","pufferfish","salmon","squid","tadpole","tropicalfish","zombie_nautilus",
  "copper_golem","iron_golem","snow_golem","npc","polar_bear",
];
const OTHERS = [
  "arrow","dragon_fireball","egg","ender_pearl","fireball","fireworks_rocket","fishing_hook","ice_ball","lightning_bolt","lingering_potion","llama_spit","shulker_bullet","small_fireball","snowball","splash_potion","thrown_trident","wind_charge_projectile","wither_skull","wither_skull_dangerous",
  "boat","chest_boat","minecart","chest_minecart","command_block_minecart","hopper_minecart","tnt_minecart",
  "agent","area_effect_cloud","armor_stand","ender_crystal","ominous_item_spawner","tnt","xp_bottle","xp_orb","eye_of_ender_signal","tripod_camera",
];
const ENTITIES = [...MONSTERS, ...THREATENINGLY, ...BOSSES, ...FRIENDLY, ...OTHERS].sort();
// Grouped options for the entity dropdown in the gift-command modal.
const ENTITY_GROUPS = [
  { label: "Monsters (hostile)", items: [...MONSTERS_BASE, "__random_monster__"] },
  { label: "Threateningly Mobs (hostile)", items: ["__random_threateningly__", ...THREATENINGLY], optional: true },
  { label: "Bosses", items: BOSSES },
  { label: "Friendly mobs", items: FRIENDLY },
  { label: "Projectiles / items", items: OTHERS.filter(x => /arrow|fireball|egg|pearl|ice_ball|lightning|potion|spit|bullet|snowball|trident|charge|skull|rocket/i.test(x)) },
  { label: "Vehicles", items: OTHERS.filter(x => /boat|minecart/i.test(x)) },
  { label: "Misc", items: OTHERS.filter(x => !/arrow|fireball|egg|pearl|ice_ball|lightning|potion|spit|bullet|snowball|trident|charge|skull|rocket|boat|minecart/i.test(x)) },
];

// Give-item presets (Minecraft /give commands). Value tokens are handled in rebuildCommand.
const GIVE_ITEMS = [
  { token: "__give_totem__", label: "Totem of Undying", emoji: "🛡️", cmd: (p) => `/give ${p} minecraft:totem_of_undying 1` },
  { token: "__give_enchanted_golden_apple__", label: "Enchanted Golden Apple", emoji: "🍎", cmd: (p) => `/give ${p} minecraft:enchanted_golden_apple 1` },
  { token: "__give_netherite_sword__", label: "Max enchant Netherite Sword", emoji: "⚔️", cmd: (p) => `/give ${p} minecraft:netherite_sword[enchantments={sharpness:5,unbreaking:3,fire_aspect:2,looting:3,sweeping_edge:3,mending:1,knockback:2}] 1` },
  { token: "__give_netherite_armor__", label: "Max enchant Full Netherite Armor", emoji: "🛡️", cmd: (p) => [
      `/give ${p} minecraft:netherite_helmet[enchantments={protection:4,unbreaking:3,mending:1,respiration:3,aqua_affinity:1}] 1`,
      `/give ${p} minecraft:netherite_chestplate[enchantments={protection:4,unbreaking:3,mending:1,thorns:3}] 1`,
      `/give ${p} minecraft:netherite_leggings[enchantments={protection:4,unbreaking:3,mending:1,swift_sneak:3}] 1`,
      `/give ${p} minecraft:netherite_boots[enchantments={protection:4,unbreaking:3,mending:1,feather_falling:4,depth_strider:3,soul_speed:3}] 1`,
    ].join("\n") },
];

// TikTok gifts available in the Philippines (latest). Used for the gift dropdowns.
const GIFT_NAMES = [
  "Rose", "TikTok", "Finger Heart", "Panda", "Rosa", "Gold Boxing Gloves", "Friendship Necklace",
  "Perfume", "Doughnut", "Capybara", "Paper Crane", "Confetti", "Hand Heart", "Money Gun",
  "Galaxy", "Mermaid", "Leon the Kitten", "Airplane", "Planet", "Diamond Flight", "Lion", "TikTok Universe",
];

// Gift name -> bundled image path (TikTok gift art). Missing ones fall back to emoji.
const GIFT_IMAGE = {
  "Rose": "/gifts/rose.webp",
  "TikTok": "/gifts/tiktok.webp",
  "Finger Heart": "/gifts/finger-heart.webp",
  "Rosa": "/gifts/rosa.webp",
  "Friendship Necklace": "/gifts/friendship-necklace.webp",
  "Perfume": "/gifts/perfume.webp",
  "Doughnut": "/gifts/doughnut.webp",
  "Paper Crane": "/gifts/paper-crane.webp",
  "Confetti": "/gifts/confetti.webp",
  "Hand Heart": "/gifts/hand-hearts.webp",
  "Money Gun": "/gifts/money-gun.webp",
  "Galaxy": "/gifts/galaxy.webp",
  "Lion": "/gifts/lion.webp",
  "TikTok Universe": "/gifts/tiktok-universe.webp",
};
const GIFT_EMOJI = {
  "Rose": "🌹", "TikTok": "🎵", "Finger Heart": "🫰", "Panda": "🐼", "Rosa": "🌷",
  "Gold Boxing Gloves": "🥊", "Friendship Necklace": "📿", "Perfume": "🌸", "Doughnut": "🍩",
  "Capybara": "🦫", "Paper Crane": "🕊️", "Confetti": "🎊", "Hand Heart": "🫶", "Money Gun": "💸",
  "Galaxy": "🌌", "Mermaid": "🧜‍♀️", "Leon the Kitten": "🐱", "Airplane": "✈️", "Planet": "🪐",
  "Diamond Flight": "💎", "Lion": "🦁", "TikTok Universe": "🌟",
};

// Entity id -> emoji thumbnail (small "image" of what will spawn). Fallback 👾.
const ENTITY_EMOJI = {
  zombie: "🧟", creeper: "💥", skeleton: "💀", spider: "🕷️", enderman: "🟣", witch: "🧙‍♀️",
  blaze: "🔥", ghast: "👻", wither: "💀", ender_dragon: "🐉", slime: "🟢", magma_cube: "🟥",
  phantom: "🦇", piglin: "🐷", piglin_brute: "🐗", hoglin: "🐗", zoglin: "🐗", zombified_piglin: "🐷",
  drowned: "🧟", husk: "🧟", stray: "💀", wither_skeleton: "💀", bogged: "💀", breeze: "🌬️",
  vex: "👻", vindicator: "⚔️", ravager: "🐂", pillager: "🏹", evoker: "🧙", illusioner: "🧙",
  shulker: "🟪", guardian: "🐟", elder_guardian: "🐟", warden: "👹", creaking: "🌲",
  "zombie_villager": "🧟", "zombie_pigman": "🐷",
  cow: "🐄", pig: "🐷", sheep: "🐑", chicken: "🐔", rabbit: "🐰", horse: "🐴", wolf: "🐺",
  cat: "🐱", ocelot: "🐱", fox: "🦊", panda: "🐼", turtle: "🐢", frog: "🐸", axolotl: "🦎",
  allay: "🧚", villager: "👨‍🌾", iron_golem: "🤖", snow_golem: "⛄", copper_golem: "🤖",
  bee: "🐝", bat: "🦇", parrot: "🦜", camel: "🐪", goat: "🐐", llama: "🦙", trader_llama: "🦙",
  dolphin: "🐬", squid: "🦑", glow_squid: "✨", cod: "🐟", salmon: "🐟", tadpole: "🐸",
  sniffer: "🐽", happy_ghast: "👻", armadillo: "🦔",
  tnt: "💣", arrow: "➡️", fireball: "🔥", lightning_bolt: "⚡", snow_golem: "⛄",
};

const numberFormat = new Intl.NumberFormat();
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function toast(message, bad = false) {
  const node = $("#toast");
  node.textContent = message;
  node.classList.toggle("bad", bad);
  node.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.add("hidden"), 2600);
}

async function api(path, body) {
  const options = body === undefined ? {} : {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || response.statusText);
  return data;
}

/* --------------------------------------------------------------- rendering */

function renderStats() {
  const totals = state.totals;
  const items = [
    ["Coins", totals.coins, true],
    ["Gifts", totals.gifts],
    ["Likes", totals.likes],
    ["Comments", totals.comments],
    ["Followers", totals.follows],
    ["Viewers", totals.viewers],
  ];

  const container = $("#stats");
  container.replaceChildren(
    ...items.map(([label, value, hot]) => {
      const card = el("div", hot ? "stat hot" : "stat");
      card.append(el("b", null, numberFormat.format(value)), el("span", null, label));
      return card;
    }),
  );
}

const KIND_ICON = {
  gift: "🎁",
  comment: "💬",
  like: "❤️",
  follow: "➕",
  share: "↗",
  subscribe: "⭐",
  member: "👤",
  viewers: "👀",
};

function describe(event) {
  switch (event.kind) {
    case "gift":
      return `${event.gift} ×${event.count} · ${event.coins} coins`;
    case "comment":
      return event.comment;
    case "like":
      return `${event.count} likes`;
    case "viewers":
      return `${event.count} watching`;
    default:
      return "";
  }
}

function renderFeed() {
  const list = $("#feed");
  if (state.feed.length === 0) {
    list.replaceChildren(el("li", "empty", "Waiting for events…"));
    return;
  }

  list.replaceChildren(
    ...state.feed.map((event) => {
      const row = el("li", event.kind);
      row.append(
        el("span", "kind", `${KIND_ICON[event.kind] ?? "•"} ${event.kind}`),
        (() => {
          const cell = el("span");
          cell.append(el("span", "who", event.user), el("span", "what", ` ${describe(event)}`));
          return cell;
        })(),
        el("span", "when", timeFormat.format(new Date(event.ts))),
      );
      return row;
    }),
  );
}

function renderRanks(selector, rows, key, suffix) {
  const list = $(selector);
  if (rows.length === 0) {
    list.replaceChildren(el("li", "empty", "Nothing yet"));
    return;
  }
  list.replaceChildren(
    ...rows.map((row) => {
      const item = el("li", null, row.user);
      item.append(el("span", "score", `${numberFormat.format(row[key])} ${suffix}`));
      return item;
    }),
  );
}

const ACTION_LABEL = {
  alert: ["alert", "alert"],
  tts: ["tts", "tts"],
  rcon: ["rcon", "rcon"],
  webhook: ["webhook", "webhook"],
};

function ruleSummary(rule) {
  const match = rule.match ?? {};
  const parts = [];
  if (match.giftName) parts.push(`gift = ${match.giftName}`);
  if (typeof match.minCoins === "number") parts.push(`coins ≥ ${match.minCoins}`);
  if (typeof match.minCount === "number") parts.push(`count ≥ ${match.minCount}`);
  if (match.keyword) parts.push(`comment contains “${match.keyword}”`);
  return parts.join(" · ") || "any payload";
}

function testPayloadFor(rule) {
  const match = rule.match ?? {};
  const base = { user: "testviewer", gift: match.giftName || "Rose", count: 1, coins: match.minCoins || 1 };
  if (rule.on === "gift" || rule.on === "any") return { ...base, kind: "gift" };
  if (rule.on === "comment") return { ...base, kind: "comment", comment: match.keyword || "hello" };
  return { ...base, kind: rule.on };
}

function getGiftCmds() {
  return giftCmdDraft ?? (state?.config?.giftCommands ?? []);
}

/* Entity ids that have a bundled Minecraft mob image in /entities/. */
const ENTITY_HAS_IMAGE = new Set([
  "allay",
  "area_effect_cloud",
  "armadillo",
  "armor_stand",
  "arrow",
  "axolotl",
  "bat",
  "blaze",
  "bogged",
  "breeze",
  "camel",
  "cat",
  "cave_spider",
  "chest_minecart",
  "chicken",
  "cod",
  "command_block_minecart",
  "copper_golem",
  "cow",
  "creaking",
  "creeper",
  "dolphin",
  "donkey",
  "dragon_fireball",
  "drowned",
  "egg",
  "elder_guardian",
  "ender_dragon",
  "ender_pearl",
  "enderman",
  "endermite",
  "evocation_illager",
  "eye_of_ender_signal",
  "fireball",
  "fireworks_rocket",
  "fishing_hook",
  "fox",
  "frog",
  "ghast",
  "glow_squid",
  "guardian",
  "happy_ghast",
  "hoglin",
  "hopper_minecart",
  "horse",
  "husk",
  "ice_ball",
  "iron_golem",
  "lightning_bolt",
  "lingering_potion",
  "llama",
  "llama_spit",
  "magma_cube",
  "minecart",
  "mooshroom",
  "mule",
  "nautilus",
  "ocelot",
  "ominous_item_spawner",
  "panda",
  "parrot",
  "phantom",
  "pig",
  "piglin",
  "piglin_brute",
  "pillager",
  "polar_bear",
  "pufferfish",
  "rabbit",
  "ravager",
  "salmon",
  "sheep",
  "shulker",
  "shulker_bullet",
  "silverfish",
  "skeleton",
  "skeleton_horse",
  "slime",
  "small_fireball",
  "sniffer",
  "snow_golem",
  "snowball",
  "spider",
  "splash_potion",
  "squid",
  "stray",
  "strider",
  "tadpole",
  "thrown_trident",
  "tnt",
  "tnt_minecart",
  "trader_llama",
  "tropicalfish",
  "turtle",
  "vex",
  "villager",
  "vindicator",
  "wandering_trader",
  "warden",
  "wind_charge_projectile",
  "witch",
  "wither",
  "wither_skeleton",
  "wither_skull",
  "wither_skull_dangerous",
  "wolf",
  "zoglin",
  "zombie",
  "zombie_horse",
  "zombie_nautilus",
  "zombie_pigman",
  "zombie_villager"
]);

function giftThumb(gift) {
  const wrap = el("span", "gc-thumb");
  const src = GIFT_IMAGE[gift];
  if (src) {
    const img = document.createElement("img");
    img.src = src;
    img.alt = gift;
    img.loading = "lazy";
    wrap.appendChild(img);
  } else {
    wrap.classList.add("emoji");
    wrap.textContent = GIFT_EMOJI[gift] || "🎁";
  }
  return wrap;
}

function spawnPreview(command) {
  const cmd = String(command || "");
  let emoji;
  let name;
  if (cmd.includes("{random_threateningly}")) {
    emoji = "🎲"; name = "random mod mob";
  } else if (cmd.includes("{random_monster}")) {
    emoji = "🎲"; name = "random monster";
  } else if (/\/give\b/.test(cmd)) {
    emoji = "🎁";
    const m = cmd.match(/minecraft:([a-z_]+)/);
    name = m ? m[1].replace(/_/g, " ") : "give item";
  } else {
    const m = cmd.match(/(?:^|[\s/])summon\s+(\S+)/);
    if (!m) {
      emoji = "—"; name = "no spawn";
    } else {
      const raw = m[1];
      const key = raw.replace(/^.*:/, "");
      emoji = ENTITY_EMOJI[key] || ENTITY_EMOJI[raw] || (raw.includes("threateningly") ? "👹" : "👾");
      name = key;
    }
  }
  const box = el("div", "gc-spawn");
  const key = name.replace(/^.*:/, "");
  if (name !== "random monster" && name !== "random mod mob" && name !== "no spawn" && ENTITY_HAS_IMAGE.has(key)) {
    const img = document.createElement("img");
    img.src = `/entities/${key}.png`;
    img.alt = name;
    img.loading = "lazy";
    img.className = "gc-spawn-img";
    box.append(img);
  } else {
    const icon = el("span", "gc-spawn-icon", emoji);
    box.append(icon);
  }
  const label = el("small", null, name);
  box.append(label);
  box.title = `Spawns: ${name}`;
  return box;
}

function renderGiftCommands() {
  const container = $("#giftCmds");
  const rows = getGiftCmds();
  if (rows.length === 0) {
    container.replaceChildren(el("p", "hint", "No gift events yet. Click + Add to create one."));
    return;
  }
  container.replaceChildren(
    ...rows.map((gc, i) => {
      const card = el("div", "rule");
      const head = el("header");
      const title = el("div", "gc-title");
      title.append(giftThumb(gc.gift));
      const giftLabel = el("strong", null, gc.gift === "*" || !gc.gift ? "Any gift" : gc.gift);
      title.append(giftLabel);
      const buttons = el("div", "row");
      const testBtn = el("button", "ghost small", "Test");
      const editBtn = el("button", "ghost small", "Edit");
      const removeBtn = el("button", "ghost small", "×");
      buttons.append(testBtn, editBtn, removeBtn);
      head.append(title, buttons);

      const cmd = el("p", null, gc.command || "(no command)");
      cmd.style.fontFamily = "ui-monospace, SFMono-Regular, Menlo, monospace";
      const metaParts = [`player: ${gc.player || state?.config?.minecraft?.player || "@p"}`, `count: ${gc.count || "gift count"}`];
      if (gc.label) metaParts.push(`overlay: ${gc.label}`);
      const meta = el("p", "hint", metaParts.join(" · "));
      const foot = el("div", "gc-foot");
      const spawn = spawnPreview(gc.command);
      foot.append(meta, spawn);

      testBtn.addEventListener("click", async () => {
        testBtn.disabled = true;
        const old = testBtn.textContent;
        testBtn.textContent = "…";
        try {
          const result = await api("/api/rcon", { command: gc.command });
          toast(result.output ? `OK: ${result.output.slice(0, 70)}` : "Command sent");
        } catch (error) {
          toast(error.message, true);
        } finally {
          testBtn.disabled = false;
          testBtn.textContent = old;
        }
      });

      editBtn.addEventListener("click", () => openGiftCmdDialog(i));
      removeBtn.addEventListener("click", () => {
        const arr = [...getGiftCmds()];
        arr.splice(i, 1);
        giftCmdDraft = arr;
        $("#saveGiftCmdsBtn").classList.remove("hidden");
        renderGiftCommands();
      });

      card.append(head, cmd, foot);
      return card;
    }),
  );
}

/* ------------------------------------------------------- gift event modal */

let gcdEditIndex = null;

function populateEntitySelect(select, includeThreat) {
  select.replaceChildren();
  const ph = document.createElement("option");
  ph.value = "";
  ph.textContent = "— pick entity (optional) —";
  select.appendChild(ph);
  for (const group of ENTITY_GROUPS) {
    if (group.optional && !includeThreat) continue;
    const og = document.createElement("optgroup");
    og.label = group.label;
    for (const ent of group.items) {
      const opt = document.createElement("option");
      opt.value = ent;
      if (ent === "__random_monster__") opt.textContent = "🎲 Random monster";
      else if (ent === "__random_threateningly__") opt.textContent = "🎲 Random Threateningly mob (this mod only)";
      else {
        const key = ent.replace(/^.*:/, "");
        const e = ENTITY_EMOJI[key] || ENTITY_EMOJI[ent] || (ent.includes("threateningly") ? "👹" : "👾");
        opt.textContent = `${e} ${ent}`;
      }
      og.appendChild(opt);
    }
    select.appendChild(og);
  }
  // Give-item presets (shown first so they are easy to find).
  const ogGive = document.createElement("optgroup");
  ogGive.label = "🎁 Give items";
  for (const g of GIVE_ITEMS) {
    const opt = document.createElement("option");
    opt.value = g.token;
    opt.textContent = `${g.emoji} ${g.label}`;
    ogGive.appendChild(opt);
  }
  select.insertBefore(ogGive, select.children[1] || null);
}

function openGiftCmdDialog(index = null) {
  gcdEditIndex = index;
  const dialog = $("#giftCmdDialog");
  const giftSelect = $("#gcdGift");
  const giftCustom = $("#gcdGiftCustom");
  const entitySelect = $("#gcdEntity");
  const playerInput = $("#gcdPlayer");
  const countInput = $("#gcdCount");
  const cmdInput = $("#gcdCommand");
  const labelInput = $("#gcdLabel");

  // Populate gift options once.
  if (giftSelect.options.length === 0) {
    const ph = document.createElement("option");
    ph.value = "";
    ph.textContent = "— pick gift —";
    giftSelect.appendChild(ph);
    for (const g of GIFT_NAMES) {
      const opt = document.createElement("option");
      opt.value = g;
      opt.textContent = `${GIFT_EMOJI[g] || "🎁"} ${g}`;
      giftSelect.appendChild(opt);
    }
    const any = document.createElement("option");
    any.value = "*";
    any.textContent = "* (any gift)";
    giftSelect.appendChild(any);
  }
  const existing = index != null ? getGiftCmds()[index] : { gift: "", command: "" };
  const knownGift = GIFT_NAMES.includes(existing.gift) || existing.gift === "*";
  giftSelect.value = knownGift ? existing.gift : "";
  giftCustom.value = knownGift ? "" : existing.gift || "";

  const cmd = existing.command || "";
  const hasThreat = /threateningly_mobs:|random_threateningly/.test(cmd);
  $("#gcdThreatMod").checked = hasThreat;
  populateEntitySelect(entitySelect, hasThreat);

  const match = cmd.match(/(?:^|[\s/])summon\s+(\S+)/);
  let preselect = "";
  if (cmd.includes("{random_threateningly}")) preselect = "__random_threateningly__";
  else if (cmd.includes("{random_monster}")) preselect = "__random_monster__";
  else {
    const giveByItem = GIVE_ITEMS.find((g) => {
      const id = g.cmd("x").match(/minecraft:[a-z_]+/)?.[0];
      return id && cmd.includes(id);
    });
    if (giveByItem) preselect = giveByItem.token;
    else if (match && ENTITIES.includes(match[1])) preselect = match[1];
  }
  entitySelect.value = preselect;
  playerInput.value = existing.player || state?.config?.minecraft?.player || "";
  countInput.value = existing.count || 1;
  cmdInput.value = existing.command || "";
  labelInput.value = existing.label || "";

  $("#gcdTestStatus").textContent = "not tested";
  $("#gcdTestStatus").className = "pill idle";
  $("#gcdOutput").textContent = "No output yet.";
  dialog.querySelector("h3").textContent = index != null ? "Edit gift event" : "Add gift event";

  giftSelect.onchange = () => {
    if (giftSelect.value) giftCustom.value = "";
  };
  const rebuildCommand = () => {
    const ent = entitySelect.value;
    if (!ent) return;
    const player = playerInput.value.trim() || "{player}";
    const give = GIVE_ITEMS.find((g) => g.token === ent);
    if (give) {
      cmdInput.value = give.cmd(player);
      return;
    }
    if (ent === "__random_monster__") {
      cmdInput.value = `/execute at ${player} run summon {random_monster} ~ ~ ~`;
    } else if (ent === "__random_threateningly__") {
      cmdInput.value = `/execute at ${player} run summon {random_threateningly} ~ ~ ~`;
    } else {
      cmdInput.value = `/execute at ${player} run summon ${ent} ~ ~ ~`;
    }
  };
  entitySelect.onchange = rebuildCommand;
  playerInput.addEventListener("input", rebuildCommand);
  countInput.addEventListener("input", rebuildCommand);
  $("#gcdThreatMod").onchange = () => {
    const previous = entitySelect.value;
    populateEntitySelect(entitySelect, $("#gcdThreatMod").checked);
    if ([...entitySelect.options].some((o) => o.value === previous)) entitySelect.value = previous;
  };

  dialog.showModal();
  cmdInput.focus();
}

function closeGiftCmdDialog() {
  $("#giftCmdDialog").close();
}

$("#gcdCancelBtn").addEventListener("click", closeGiftCmdDialog);

$("#gcdTestBtn").addEventListener("click", async () => {
  const command = $("#gcdCommand").value.trim();
  if (!command) {
    toast("Type a command first", true);
    return;
  }
  const status = $("#gcdTestStatus");
  const out = $("#gcdOutput");
  status.textContent = "testing…";
  status.className = "pill idle";
  out.textContent = `> ${command}\n…`;
  try {
    const result = await api("/api/rcon", { command });
    status.textContent = "sent";
    status.className = "pill live";
    out.textContent = `> ${command}\n${result.output || "(sent — no output)"}`;
    toast("Command sent — check the game");
  } catch (error) {
    status.textContent = "failed";
    status.className = "pill error";
    out.textContent = `> ${command}\nERROR: ${error.message}`;
    toast(error.message, true);
  }
});

$("#giftCmdForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const gift = $("#gcdGift").value || $("#gcdGiftCustom").value.trim() || "*";
  const command = $("#gcdCommand").value.trim();
  if (!command) {
    toast("Enter a command", true);
    return;
  }
  const player = $("#gcdPlayer").value.trim();
  const count = Number($("#gcdCount").value) || 1;
  const label = $("#gcdLabel").value.trim();
  const arr = [...getGiftCmds()];
  const entry = { gift, command };
  if (player) entry.player = player;
  if (count > 1) entry.count = count;
  if (label) entry.label = label;
  if (gcdEditIndex != null && arr[gcdEditIndex]) arr[gcdEditIndex] = entry;
  else arr.push(entry);
  giftCmdDraft = arr;
  $("#saveGiftCmdsBtn").classList.remove("hidden");
  closeGiftCmdDialog();
  renderGiftCommands();
  toast(gcdEditIndex != null ? "Gift event updated — click Save" : "Gift event added — click Save");
  gcdEditIndex = null;
});

function renderRules() {
  const container = $("#rules");
  container.replaceChildren(
    ...state.rules.map((rule) => {
      const card = el("div", rule.enabled === false ? "rule off" : "rule");
      const head = el("header");
      const name = el("strong", null, rule.name || rule.id);
      const toggle = el("input");
      toggle.type = "checkbox";
      toggle.checked = rule.enabled !== false;
      toggle.title = "Enable / disable";
      toggle.addEventListener("change", () => {
        const next = state.rules.map((r) => (r.id === rule.id ? { ...r, enabled: toggle.checked } : r));
        saveRules(next);
      });
      head.append(name, toggle);

      const meta = el("p", null, `on ${rule.on} · ${ruleSummary(rule)}`);
      const actions = el("div", "actions");
      for (const action of rule.actions) {
        const [cls, label] = ACTION_LABEL[action.type] ?? ["", action.type];
        actions.append(el("span", `tag ${cls}`, label));
      }
      const test = el("button", "ghost small", "Test");
      test.addEventListener("click", async () => {
        try {
          await api("/api/test", testPayloadFor(rule));
          toast(`Tested “${rule.name || rule.id}”`);
        } catch (error) {
          toast(error.message, true);
        }
      });
      actions.append(test);

      card.append(head, meta, actions);
      return card;
    }),
  );

  if (editingJson) $("#rulesJson").value = JSON.stringify(state.rules, null, 2);
}

function renderLog() {
  const pre = $("#log");
  pre.replaceChildren(
    ...state.log.map((entry) => {
      const line = el("div", entry.level, `${timeFormat.format(new Date(entry.ts))}  ${entry.text}`);
      return line;
    }),
  );
}

function renderStatus() {
  const pill = $("#status");
  const { source } = state;
  if (state.config.source.type === "demo") {
    pill.textContent = "demo";
    pill.className = "pill demo";
    pill.title = "No TikTok connection — use Simulate to test rules";
    return;
  }
  if (source.connected) {
    pill.textContent = "live";
    pill.className = "pill live";
    pill.title = "Receiving events from TikFinity";
  } else if (source.error) {
    pill.textContent = "offline";
    pill.className = "pill error";
    pill.title = source.error;
  } else {
    pill.textContent = "waiting";
    pill.className = "pill idle";
    pill.title = "Waiting for TikFinity";
  }
}

function syncSourceFields() {
  const type = $("#sourceType").value;
  $("#sourceUrl").classList.toggle("hidden", type !== "tikfinity");
  $("#handle").classList.toggle("hidden", type !== "bridge");
}

function renderConfigInputs() {
  if (document.activeElement === $("#sourceUrl")) return;
  $("#sourceType").value = state.config.source.type;
  $("#sourceUrl").value = state.config.source.url;
  $("#handle").value = state.config.source.handle ?? "";
  $("#ttsEngine").value = state.config.overlay.engine;
  syncSourceFields();

  $("#mcEnabled").checked = state.config.minecraft.enabled;
  $("#mcType").value = state.config.minecraft.type || "rcon";
  $("#mcPath").value = state.config.minecraft.path || "/command";
  $("#mcHost").value = state.config.minecraft.host;
  $("#mcPort").value = state.config.minecraft.port;
  $("#mcPlayer").value = state.config.minecraft.player || "";
  $("#mcPassword").placeholder = state.config.passwordSet ? "saved — type to replace" : "rcon password";
  $("#mcKey").placeholder = state.config.keySet ? "saved — type to replace" : "servertap key (optional)";
  syncMcFields();
}

function render() {
  renderStatus();
  renderStats();
  renderFeed();
  renderRanks("#topGifters", state.topGifters, "coins", "coins");
  renderRanks("#topLikers", state.topLikers, "likes", "likes");
  renderRules();
  renderGiftCommands();
  $("#saveGiftCmdsBtn").classList.toggle("hidden", giftCmdDraft === null);
  renderLog();
  renderConfigInputs();
  $("#overlayUrl").textContent = `${location.origin}/overlay`;
  renderProfiles();
}

/* ------------------------------------------------------------------ actions */

async function saveRules(rules) {
  try {
    state = await api("/api/rules", { rules });
    render();
    toast("Rules saved");
  } catch (error) {
    toast(error.message, true);
  }
}

$("#connectBtn").addEventListener("click", async () => {
  try {
    state = await api("/api/config", {
      source: {
        type: $("#sourceType").value,
        url: $("#sourceUrl").value.trim(),
        handle: $("#handle").value.trim(),
      },
    });
    render();
    toast("Connecting…");
  } catch (error) {
    toast(error.message, true);
  }
});

$("#sourceType").addEventListener("change", syncSourceFields);

$("#ttsEngine").addEventListener("change", async () => {
  try {
    state = await api("/api/config", { overlay: { engine: $("#ttsEngine").value } });
    render();
    toast("TTS engine saved");
  } catch (error) {
    toast(error.message, true);
  }
});

function syncMcFields() {
  const type = $("#mcType").value;
  const isTap = type === "servertap";
  const isHttp = type === "http";
  const isTik = type === "tikfinity";
  $("#mcPasswordRow").classList.toggle("hidden", isTap || isHttp || isTik);
  $("#mcKeyRow").classList.toggle("hidden", !(isTap || isHttp));
  $("#mcPathRow").classList.toggle("hidden", !isHttp);
  $("#mcTypeHint").classList.toggle("hidden", !(isTap || isHttp || isTik));
  if (isTap) $("#mcTypeHint").innerHTML = "Singleplayer: install the <strong>TikFiniTok</strong> mod (NeoForge) into your world's mods folder, enable cheats, then connect to 127.0.0.1:4567. Commands run as you.";
  if (isHttp) $("#mcTypeHint").innerHTML = "Fabric/singleplayer: install a command-bridge mod that exposes an HTTP endpoint (POST host:port/command with {\"command\":...}), e.g. a Fabric RCON/bridge mod. Default port 8765.";
  if (isTik) $("#mcTypeHint").innerHTML = "Fabric/singleplayer: install the <strong>TikFinity 2</strong> mod, join a world (cheats on), then connect to 127.0.0.1:4567. Commands run as you (fire-and-forget, no output).";
  if ((isTap || isTik) && !$("#mcPort").dataset.touched) $("#mcPort").value = 4567;
  if (isHttp && !$("#mcPort").dataset.touched) $("#mcPort").value = 8765;
  if (type === "rcon" && !$("#mcPort").dataset.touched) $("#mcPort").value = 25575;
}
$("#mcType").addEventListener("change", syncMcFields);
$("#mcPort").addEventListener("input", () => { $("#mcPort").dataset.touched = "1"; });

async function refreshPlayers() {
  const select = $("#mcPlayerSelect");
  select.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "— loading —";
  select.appendChild(placeholder);
  try {
    const res = await fetch("/api/players");
    const data = await res.json();
    select.replaceChildren();
    const none = document.createElement("option");
    none.value = "";
    none.textContent = "— select player —";
    select.appendChild(none);
    for (const p of data.players ?? []) {
      const opt = document.createElement("option");
      opt.value = p;
      opt.textContent = p;
      select.appendChild(opt);
    }
    if ((data.players ?? []).length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = data.error ? `(${data.error})` : "(no players found)";
      select.appendChild(opt);
    }
    toast(`Loaded ${data.players?.length ?? 0} player(s)`);
  } catch (error) {
    select.replaceChildren();
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = `(error: ${error.message})`;
    select.appendChild(opt);
    toast(error.message, true);
  }
}

$("#mcPlayerSelect").addEventListener("change", () => {
  if ($("#mcPlayerSelect").value) $("#mcPlayer").value = $("#mcPlayerSelect").value;
});

$("#refreshPlayersBtn").addEventListener("click", refreshPlayers);

$("#rconForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    state = await api("/api/config", {
      minecraft: {
        enabled: $("#mcEnabled").checked,
        type: $("#mcType").value,
        host: $("#mcHost").value.trim(),
        port: Number($("#mcPort").value),
        password: $("#mcPassword").value,
        key: $("#mcKey").value,
        path: $("#mcPath").value.trim() || "/command",
        player: $("#mcPlayer").value.trim(),
      },
    });
    $("#mcPassword").value = "";
    $("#mcKey").value = "";
    render();
    toast("Minecraft settings saved");
  } catch (error) {
    toast(error.message, true);
  }
});

function showRconOutput(text, bad = false) {
  const node = $("#rconOutput");
  node.textContent = text || "(no output)";
  node.classList.toggle("error", bad);
}

$("#rconBtn").addEventListener("click", async () => {
  const command = $("#rconCmd").value.trim();
  if (!command) return;
  showRconOutput(`> ${command}\n…`);
  try {
    const result = await api("/api/rcon", { command });
    showRconOutput(`> ${command}\n${result.output || "(no output)"}`);
    toast(result.output ? `OK: ${result.output.slice(0, 70)}` : "Command sent");
  } catch (error) {
    showRconOutput(`> ${command}\nERROR: ${error.message}`, true);
    toast(error.message, true);
  }
});

$("#rconCmd").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    $("#rconBtn").click();
  }
});

$("#testConnBtn").addEventListener("click", async () => {
  const type = $("#mcType").value;
  const isTap = type === "servertap";
  const isHttp = type === "http";
  const isTik = type === "tikfinity";
  const command = (isTap || isHttp || isTik) ? $("#rconCmd").value.trim() : ($("#rconCmd").value.trim() || "list");
  const status = $("#rconStatus");
  status.textContent = "testing…";
  status.className = "pill idle";
  showRconOutput(`> ${command}\n…`);
  try {
    const result = await api("/api/rcon", { command });
    status.textContent = "connected";
    status.className = "pill live";
    showRconOutput(`> ${command}\n${result.output || "(connected — no output)"}`);
    toast("RCON connection OK");
  } catch (error) {
    status.textContent = "failed";
    status.className = "pill error";
    showRconOutput(`> ${command}\nERROR: ${error.message}`, true);
    toast(error.message, true);
  }
});

$("#addGiftCmdBtn").addEventListener("click", () => openGiftCmdDialog(null));

$("#saveGiftCmdsBtn").addEventListener("click", async () => {
  try {
    state = await api("/api/giftcommands", { commands: getGiftCmds() });
    giftCmdDraft = null;
    $("#saveGiftCmdsBtn").classList.add("hidden");
    render();
    toast("Gift commands saved");
  } catch (error) {
    toast(error.message, true);
  }
});

$("#simForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target).entries());
  try {
    await api("/api/test", {
      kind: data.kind,
      user: data.user,
      gift: data.gift,
      count: Number(data.count),
      coins: Number(data.coins),
      comment: data.comment,
    });
    toast("Event fired");
  } catch (error) {
    toast(error.message, true);
  }
});

$("#resetBtn").addEventListener("click", async () => {
  try {
    state = await api("/api/reset", {});
    render();
    toast("Session reset");
  } catch (error) {
    toast(error.message, true);
  }
});

$("#copyOverlay").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("#overlayUrl").textContent);
    toast("Overlay URL copied");
  } catch {
    toast("Copy failed — select the URL manually", true);
  }
});

$("#editJsonBtn").addEventListener("click", () => {
  editingJson = !editingJson;
  $("#rulesJson").classList.toggle("hidden", !editingJson);
  $("#saveRulesBtn").classList.toggle("hidden", !editingJson);
  $("#rulesError").classList.add("hidden");
  $("#editJsonBtn").textContent = editingJson ? "Cancel" : "Edit JSON";
  if (editingJson) {
    $("#rulesJson").value = JSON.stringify(state.rules, null, 2);
    $("#rulesJson").focus();
  }
});

$("#saveRulesBtn").addEventListener("click", async () => {
  let parsed;
  try {
    parsed = JSON.parse($("#rulesJson").value);
  } catch (error) {
    $("#rulesError").textContent = `Invalid JSON: ${error.message}`;
    $("#rulesError").classList.remove("hidden");
    return;
  }
  try {
    state = await api("/api/rules", parsed);
    $("#rulesError").classList.add("hidden");
    render();
    toast("Rules saved");
  } catch (error) {
    $("#rulesError").textContent = error.message;
    $("#rulesError").classList.remove("hidden");
  }
});

/* ---------------------------------------------------------------- profiles */

let profiles = [];

async function loadProfiles() {
  try {
    const data = await api("/api/profiles");
    profiles = data.profiles ?? [];
  } catch {
    profiles = [];
  }
  renderProfiles();
}

function renderProfiles() {
  const container = $("#profiles");
  if (!container) return;
  if (!profiles.length) {
    container.replaceChildren(el("li", "empty", "No profiles yet"));
    return;
  }
  container.replaceChildren(...profiles.map((p) => {
    const li = el("li");
    const name = el("span", null, p.name);
    name.title = p.savedAt ? `saved ${new Date(p.savedAt).toLocaleString()}` : "";
    const row = el("span", "row");
    const loadBtn = el("button", "ghost small", "Load");
    const delBtn = el("button", "ghost small", "×");
    loadBtn.addEventListener("click", async () => {
      try {
        state = await api("/api/profiles/load", { id: p.id });
        giftCmdDraft = null;
        editingJson = false;
        render();
        toast(`Profile "${p.name}" loaded`);
      } catch (error) {
        toast(error.message, true);
      }
    });
    delBtn.addEventListener("click", async () => {
      try {
        await api("/api/profiles/delete", { id: p.id });
        await loadProfiles();
        toast(`Profile "${p.name}" deleted`);
      } catch (error) {
        toast(error.message, true);
      }
    });
    row.append(loadBtn, delBtn);
    li.append(name, row);
    return li;
  }));
}

$("#saveProfileBtn").addEventListener("click", async () => {
  try {
    const name = $("#profileName").value.trim();
    if (!name) throw new Error("Profile name is required");
    // Snapshot the whole configured state, including any unsaved gift-command draft
    // and any in-progress rules JSON edit.
    let rulesSnapshot = state?.rules ?? [];
    if (editingJson) {
      try { rulesSnapshot = JSON.parse($("#rulesJson").value); } catch { /* fall back to saved rules */ }
    }
    await api("/api/profiles", {
      name,
      giftCommands: getGiftCmds(),
      rules: rulesSnapshot,
    });
    $("#profileName").value = "";
    await loadProfiles();
    toast("Profile saved");
  } catch (error) {
    toast(error.message, true);
  }
});

// Export the current setup to a JSON file (offline backup / sharing).
$("#exportProfileBtn").addEventListener("click", () => {
  try {
    let rulesSnapshot = state?.rules ?? [];
    if (editingJson) {
      try { rulesSnapshot = JSON.parse($("#rulesJson").value); } catch { /* fall back */ }
    }
    const payload = {
      name: $("#profileName").value.trim() || "adi-tiktok-interactives-profile",
      savedAt: new Date().toISOString(),
      config: { ...(state?.config ?? {}) },
      giftCommands: getGiftCmds(),
      rules: rulesSnapshot,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${payload.name}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Profile exported");
  } catch (error) {
    toast(error.message, true);
  }
});

// Import a profile from a JSON file and apply it.
$("#importProfileBtn").addEventListener("click", () => $("#importProfileFile").click());

$("#importProfileFile").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const incoming = data.config ?? data ?? {};
    // Apply config
    await api("/api/config", {
      source: incoming.source,
      minecraft: incoming.minecraft,
      overlay: incoming.overlay,
    });
    // Apply gift commands
    const cmds = data.giftCommands ?? incoming.giftCommands;
    if (cmds !== undefined) await api("/api/giftcommands", { commands: cmds });
    // Apply rules
    const r = data.rules ?? incoming.rules;
    if (r !== undefined) await api("/api/rules", r);
    // Also store it as a named profile so it shows up in the list.
    const importedName = String(data.name ?? "").trim();
    if (importedName) {
      try {
        let rulesSnapshot = r !== undefined ? r : (state?.rules ?? []);
        await api("/api/profiles", {
          name: importedName,
          giftCommands: cmds !== undefined ? cmds : getGiftCmds(),
          rules: rulesSnapshot,
        });
        await loadProfiles();
      } catch { /* non-fatal */ }
    }
    giftCmdDraft = null;
    editingJson = false;
    toast("Profile imported");
  } catch (error) {
    toast(error.message, true);
  }
});

/* ---------------------------------------------------------------- websocket */

function connectSocket() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(`${protocol}//${location.host}/ws?role=dash`);

  socket.addEventListener("message", (message) => {
    const payload = JSON.parse(message.data);
    if (payload.kind === "state") {
      state = payload.state;
      render();
    }
  });

  socket.addEventListener("close", () => setTimeout(connectSocket, 1500));
}

async function boot() {
  try {
    state = await api("/api/state");
    render();
    loadProfiles();
  } catch (error) {
    toast(`Cannot reach the server: ${error.message}`, true);
  }
  connectSocket();
}

boot();
