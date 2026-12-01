import { join } from "node:path";
import { loadConfig, loadRules, saveConfig, saveRules, type Config } from "./lib/config";
import { makeTestEvent, normalizeTikFinity, type LiveEvent } from "./lib/normalize";
import { Rcon } from "./lib/rcon";
import { ServerTap } from "./lib/servertap";
import { HttpBridge } from "./lib/httpbridge";
import { TikFinityMod } from "./lib/tikfinity";
import { fill, matches, validateRules, type Action, type Rule } from "./lib/rules";
import { deleteProfile, listProfiles, loadProfile, saveProfile } from "./lib/profiles";

const PUBLIC_DIR = join(import.meta.dir, "public");

let config: Config = loadConfig();
let rules: Rule[] = loadRules();

const totals = { coins: 0, gifts: 0, comments: 0, likes: 0, follows: 0, shares: 0, viewers: 0 };
const feed: LiveEvent[] = [];
const gifters = new Map<string, { user: string; avatar: string; coins: number; gifts: number }>();
const likers = new Map<string, { user: string; avatar: string; likes: number }>();
const log: { ts: number; level: "info" | "warn" | "error" | "rcon"; text: string }[] = [];

const source = {
  type: config.source.type,
  connected: false,
  url: config.source.url,
  error: "",
  lastEventAt: 0,
};

let socket: WebSocket | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelay = 1000;
let bridgeProc: ReturnType<typeof Bun.spawn> | null = null;
let bridgeRetry: ReturnType<typeof setTimeout> | null = null;
let rcon: Rcon | null = null;
let servertap: ServerTap | null = null;
let httpbridge: HttpBridge | null = null;
let tikfinity: TikFinityMod | null = null;

/* ------------------------------------------------------------------ rcon */

/** Target player for {player} placeholders. Falls back to the nearest player. */
function playerName(): string {
  return config.minecraft.player?.trim() || "@p";
}

/** Vanilla hostile mobs used by the "random monster" option. Bosses are excluded. */
const RANDOM_MONSTERS = [
  "blaze","bogged","breeze","cave_spider","creaking","creeper","drowned","elder_guardian","enderman","endermite","evocation_illager","ghast","guardian","hoglin","husk","magma_cube","phantom","piglin","piglin_brute","pillager","ravager","shulker","silverfish","skeleton","slime","spider","stray","vex","vindicator","warden","witch","wither_skeleton","zoglin","zombie","zombie_pigman","zombie_villager",
];

/** Mobs from the Threateningly Mobs mod. Only used when that mod is installed. */
const THREATENINGLY_MOBS = [
  "threateningly_mobs:abyss_fang","threateningly_mobs:armor_of_desert","threateningly_mobs:basalt_wyvern","threateningly_mobs:beast_horseshoe_crab","threateningly_mobs:blastrock","threateningly_mobs:cannon_crab","threateningly_mobs:castylosaurus","threateningly_mobs:cave_hunter","threateningly_mobs:copas","threateningly_mobs:corrupted_heroic_soul","threateningly_mobs:devourer","threateningly_mobs:dracoscorpius","threateningly_mobs:dungeon_guardian","threateningly_mobs:earthdrill","threateningly_mobs:earthloong","threateningly_mobs:elite_zombie_warrior","threateningly_mobs:executioner","threateningly_mobs:ferox_deathworm","threateningly_mobs:ferox_iceworm","threateningly_mobs:fire_lizard","threateningly_mobs:flamehorn","threateningly_mobs:flamelarva","threateningly_mobs:flamestorm","threateningly_mobs:forest_drake","threateningly_mobs:hydra","threateningly_mobs:ice_broodmother","threateningly_mobs:ice_weaver","threateningly_mobs:inferno","threateningly_mobs:lich","threateningly_mobs:lindworm","threateningly_mobs:mega_aphid","threateningly_mobs:megablastrock","threateningly_mobs:moon_priest","threateningly_mobs:nibbler","threateningly_mobs:plague_bird","threateningly_mobs:red_triplefish","threateningly_mobs:regalhart","threateningly_mobs:riptooth","threateningly_mobs:rock_cannon","threateningly_mobs:sandworm","threateningly_mobs:scorch_golem","threateningly_mobs:shadow_spider","threateningly_mobs:skeleton_predator","threateningly_mobs:solscarab_maximus","threateningly_mobs:steelboar","threateningly_mobs:terradragon","threateningly_mobs:tide_specter","threateningly_mobs:titan_rabbit","threateningly_mobs:undead_paladin",
];

/** Replaces {random_monster} and {random_threateningly} with a random mob from the matching list. */
function resolveRandomMonster(command: string): string {
  let out = command;
  if (out.includes("{random_monster}")) {
    out = out.replaceAll("{random_monster}", RANDOM_MONSTERS[Math.floor(Math.random() * RANDOM_MONSTERS.length)]);
  }
  if (out.includes("{random_threateningly}")) {
    out = out.replaceAll("{random_threateningly}", THREATENINGLY_MOBS[Math.floor(Math.random() * THREATENINGLY_MOBS.length)]);
  }
  return out;
}

function rconClient(): Rcon | null {
  if (!config.minecraft.enabled) return null;
  if (config.minecraft.type !== "rcon") return null;
  if (!rcon) rcon = new Rcon(config.minecraft.host, config.minecraft.port, config.minecraft.password);
  return rcon;
}

function resetRcon() {
  rcon?.close();
  rcon = null;
}

function servertapClient(): ServerTap | null {
  if (!config.minecraft.enabled) return null;
  if (config.minecraft.type !== "servertap") return null;
  if (!servertap) servertap = new ServerTap(config.minecraft.host, config.minecraft.port, config.minecraft.key);
  return servertap;
}

function resetServertap() {
  servertap?.close();
  servertap = null;
}

function httpBridgeClient(): HttpBridge | null {
  if (!config.minecraft.enabled) return null;
  if (config.minecraft.type !== "http") return null;
  if (!httpbridge) httpbridge = new HttpBridge(config.minecraft.host, config.minecraft.port, config.minecraft.path, config.minecraft.key);
  return httpbridge;
}

function resetHttpBridge() {
  httpbridge = null;
}

function tikfinityClient(): TikFinityMod | null {
  if (!config.minecraft.enabled) return null;
  if (config.minecraft.type !== "tikfinity") return null;
  if (!tikfinity) tikfinity = new TikFinityMod(config.minecraft.host, config.minecraft.port);
  return tikfinity;
}

function resetTikfinity() {
  tikfinity = null;
}

async function runOneMinecraftCommand(filled: string) {
  if (config.minecraft.type === "servertap") {
    const client = servertapClient();
    if (!client) { pushLog("warn", `ServerTap is off — skipped: ${filled}`); return; }
    try {
      const output = await client.send(filled);
      pushLog("rcon", `> ${filled}${output ? `\n${output}` : ""}`);
    } catch (error) {
      resetServertap();
      pushLog("error", `ServerTap failed: ${(error as Error).message}`);
    }
  } else if (config.minecraft.type === "http") {
    const client = httpBridgeClient();
    if (!client) { pushLog("warn", `HTTP bridge is off — skipped: ${filled}`); return; }
    try {
      const output = await client.send(filled);
      pushLog("rcon", `> ${filled}${output ? `\n${output}` : ""}`);
    } catch (error) {
      resetHttpBridge();
      pushLog("error", `HTTP bridge failed: ${(error as Error).message}`);
    }
  } else if (config.minecraft.type === "tikfinity") {
    const client = tikfinityClient();
    if (!client) { pushLog("warn", `TikFinity mod is off — skipped: ${filled}`); return; }
    try {
      const output = await client.send(filled);
      pushLog("rcon", `> ${filled}${output ? `\n${output}` : ""}`);
    } catch (error) {
      resetTikfinity();
      pushLog("error", `TikFinity mod failed: ${(error as Error).message}`);
    }
  } else {
    const client = rconClient();
    if (!client) { pushLog("warn", `RCON is off — skipped: ${filled}`); return; }
    try {
      const output = await client.send(filled);
      pushLog("rcon", `> ${filled}${output ? `\n${output}` : ""}`);
    } catch (error) {
      resetRcon();
      pushLog("error", `RCON failed: ${(error as Error).message}`);
    }
  }
}

async function runMinecraftCommand(command: string) {
  // Support multi-line command blocks (e.g. full armor = 4 /give commands).
  const lines = String(command ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    await runOneMinecraftCommand(resolveRandomMonster(line));
  }
}

/* ------------------------------------------------------------------ state */

function snapshot() {
  return {
    source,
    totals,
    feed,
    rules,
    log,
    config: {
      ...config,
      minecraft: { ...config.minecraft, password: "", key: "" },
      passwordSet: Boolean(config.minecraft.password),
      keySet: Boolean(config.minecraft.key),
    },
    topGifters: [...gifters.values()].sort((a, b) => b.coins - a.coins).slice(0, 5),
    topLikers: [...likers.values()].sort((a, b) => b.likes - a.likes).slice(0, 5),
  };
}

function cleanGiftCommands(list: unknown): any[] {
  if (!Array.isArray(list)) throw new Error("Gift commands must be an array, or { commands: [...] }");
  return list.map((gc: any, index: number) => {
    if (!gc || typeof gc !== "object") throw new Error(`Gift command #${index + 1} is not an object`);
    const gift = String(gc.gift ?? "").trim();
    const command = String(gc.command ?? "").trim();
    if (!command) throw new Error(`Gift command #${index + 1} needs a "command"`);
    const player = String(gc.player ?? "").trim();
    const count = Number(gc.count);
    const label = String(gc.label ?? "").trim();
    const entry: any = { gift, command };
    if (player) entry.player = player;
    if (Number.isFinite(count) && count > 0) entry.count = count;
    if (label) entry.label = label;
    return entry;
  });
}

function broadcastState() {
  const payload = { kind: "state", state: snapshot() };
  publish("dash", payload);
  publish("overlay", payload);
}

function pushLog(level: "info" | "warn" | "error" | "rcon", text: string) {
  log.unshift({ ts: Date.now(), level, text });
  if (log.length > 60) log.pop();
  broadcastState();
}

function publish(topic: "dash" | "overlay", payload: unknown) {
  server.publish(topic, JSON.stringify(payload));
}

/* ---------------------------------------------------------------- actions */

async function runAction(action: Action, event: LiveEvent) {
  switch (action.type) {
    case "alert": {
      publish("overlay", {
        kind: "alert",
        text: fill(action.text, event, { player: playerName() }),
        user: event.user,
        avatar: event.avatar,
        accent: action.accent ?? "#fe2c55",
        durationMs: action.durationMs ?? config.overlay.defaultDurationMs,
      });
      break;
    }
    case "tts": {
      if (!config.overlay.tts) break;
      const text = fill(action.text, event, { player: playerName() });
      // OBS browser sources often have no speech voices on macOS, so the default
      // there is the system `say` command running on the streaming machine.
      if (config.overlay.engine === "say" && process.platform === "darwin") {
        try {
          Bun.spawn({ cmd: ["say", text], stdout: "ignore", stderr: "ignore" });
        } catch (error) {
          pushLog("warn", `say failed: ${(error as Error).message}`);
        }
      } else {
        publish("overlay", { kind: "tts", text });
      }
      break;
    }
    case "rcon": {
      const command = resolveRandomMonster(fill(action.command, event, { player: playerName() }));
      if (config.minecraft.type === "servertap") {
        const client = servertapClient();
        if (!client) {
          pushLog("warn", `ServerTap is off — skipped: ${command}`);
          break;
        }
        try {
          const output = await client.send(command);
          pushLog("rcon", `> ${command}${output ? `\n${output}` : ""}`);
        } catch (error) {
          resetServertap();
          pushLog("error", `ServerTap failed: ${(error as Error).message}`);
        }
      } else if (config.minecraft.type === "http") {
        const client = httpBridgeClient();
        if (!client) {
          pushLog("warn", `HTTP bridge is off — skipped: ${command}`);
          break;
        }
        try {
          const output = await client.send(command);
          pushLog("rcon", `> ${command}${output ? `\n${output}` : ""}`);
        } catch (error) {
          resetHttpBridge();
          pushLog("error", `HTTP bridge failed: ${(error as Error).message}`);
        }
      } else if (config.minecraft.type === "tikfinity") {
        const client = tikfinityClient();
        if (!client) {
          pushLog("warn", `TikFinity mod is off — skipped: ${command}`);
          break;
        }
        try {
          const output = await client.send(command);
          pushLog("rcon", `> ${command}${output ? `\n${output}` : ""}`);
        } catch (error) {
          resetTikfinity();
          pushLog("error", `TikFinity mod failed: ${(error as Error).message}`);
        }
      } else {
        const client = rconClient();
        if (!client) {
          pushLog("warn", `RCON is off — skipped: ${command}`);
          break;
        }
        try {
          const output = await client.send(command);
          pushLog("rcon", `> ${command}${output ? `\n${output}` : ""}`);
        } catch (error) {
          resetRcon();
          pushLog("error", `RCON failed: ${(error as Error).message}`);
        }
      }
      break;
    }
    case "webhook": {
      try {
        await fetch(action.url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: fill(action.text ?? "", event, { player: playerName() }), event }),
        });
      } catch (error) {
        pushLog("warn", `Webhook failed: ${(error as Error).message}`);
      }
      break;
    }
  }
}

/* ---------------------------------------------------------------- cooldowns */

const cooldowns = new Map<string, { global: number; users: Map<string, number> }>();

function cooldownOk(rule: Rule, event: LiveEvent): boolean {
  const now = Date.now();
  const entry = cooldowns.get(rule.id) ?? { global: 0, users: new Map<string, number>() };

  if (rule.cooldownMs && now - entry.global < rule.cooldownMs) return false;
  if (rule.userCooldownMs) {
    const last = entry.users.get(event.user) ?? 0;
    if (now - last < rule.userCooldownMs) return false;
  }

  entry.global = now;
  entry.users.set(event.user, now);
  cooldowns.set(rule.id, entry);
  return true;
}

/* ------------------------------------------------------------------ ingest */

const lastRepeat = new Map<string, number>();

function ingest(event: LiveEvent) {
  source.lastEventAt = Date.now();

  switch (event.kind) {
    case "gift": {
      // TikFinity repeats a combo as repeatCount 1,2,3...; only count the delta.
      const key = `${event.userId || event.user}::${event.gift}`;
      const previous = lastRepeat.get(key) ?? 0;
      const total = Math.max(1, event.count || 1);
      const delta = total > previous ? total - previous : total;
      lastRepeat.set(key, total);
      if (lastRepeat.size > 2000) lastRepeat.clear();

      event.count = Math.max(1, delta);
      event.coins = event.unitCoins * event.count;

      totals.coins += event.coins;
      totals.gifts += 1;

      const gifter = gifters.get(event.user) ?? { user: event.user, avatar: "", coins: 0, gifts: 0 };
      gifter.coins += event.coins;
      gifter.gifts += 1;
      if (event.avatar) gifter.avatar = event.avatar;
      gifters.set(event.user, gifter);
      break;
    }
    case "like": {
      totals.likes += event.count;
      const liker = likers.get(event.user) ?? { user: event.user, avatar: "", likes: 0 };
      liker.likes += event.count;
      if (event.avatar) liker.avatar = event.avatar;
      likers.set(event.user, liker);
      break;
    }
    case "comment":
      totals.comments += 1;
      break;
    case "follow":
      totals.follows += 1;
      break;
    case "share":
      totals.shares += 1;
      break;
    case "viewers":
      totals.viewers = event.count;
      break;
  }

  feed.unshift(event);
  if (feed.length > 40) feed.pop();
  broadcastState();

  if (event.kind === "gift" && config.minecraft.enabled && Array.isArray(config.giftCommands)) {
    for (const gc of config.giftCommands) {
      const gift = String(gc?.gift ?? "").trim();
      const command = String(gc?.command ?? "").trim();
      if (!command) continue;
      if (gift && gift !== "*" && gift.toLowerCase() !== event.gift.toLowerCase()) continue;
      const player = String(gc?.player ?? "").trim() || playerName();
      const count = Math.min(Math.max(Number(gc?.count) || event.count || 1, 1), 20);
      // Resolve the random mob choice ONCE per gift so the same mob is summoned `count` times (not a different one each repetition).
      const filled = resolveRandomMonster(fill(command, event, { player }));
      void (async () => {
        for (let i = 0; i < count; i++) await runMinecraftCommand(filled);
      })();
    }
  }

  for (const rule of rules) {
    if (!matches(rule, event)) continue;
    if (!cooldownOk(rule, event)) continue;
    for (const action of rule.actions) void runAction(action, event);
  }
}

/* ------------------------------------------------------------------ source */

async function readLines(stream: ReadableStream<Uint8Array> | undefined, onLine: (line: string) => void) {
  if (!stream) return;
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let index: number;
      while ((index = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (line) onLine(line);
      }
    }
  } catch {
    /* stream closed */
  }

  const tail = buffer.trim();
  if (tail) onLine(tail);
}

function stopBridge() {
  if (bridgeRetry) {
    clearTimeout(bridgeRetry);
    bridgeRetry = null;
  }
  const proc = bridgeProc;
  bridgeProc = null;
  if (proc) {
    try {
      proc.kill();
    } catch {
      /* already gone */
    }
  }
}

function startBridge() {
  stopBridge();

  const parts = [config.source.bridgeCommand, config.source.handle]
    .filter(Boolean)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) {
    source.error = "No bridge command configured";
    broadcastState();
    return;
  }

  const proc = Bun.spawn({
    cmd: parts,
    cwd: import.meta.dir,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, PYTHONUNBUFFERED: "1" },
  });
  bridgeProc = proc;
  pushLog("info", `Bridge started: ${parts.join(" ")}`);

  void readLines(proc.stdout as ReadableStream<Uint8Array>, (line) => {
    let payload: unknown;
    try {
      payload = JSON.parse(line);
    } catch {
      return;
    }
    const event = normalizeTikFinity(payload);
    if (!event) return;
    source.connected = true;
    source.error = "";
    ingest(event);
  });

  void readLines(proc.stderr as ReadableStream<Uint8Array>, (line) => {
    pushLog(/error|traceback|failed/i.test(line) ? "warn" : "info", `bridge: ${line.slice(0, 300)}`);
  });

  void proc.exited.then((code) => {
    if (bridgeProc !== proc) return;
    bridgeProc = null;
    source.connected = false;
    source.error = `Bridge exited (code ${code}) — retrying in 5s`;
    pushLog("warn", source.error);
    bridgeRetry = setTimeout(startBridge, 5000);
  });
}

function disconnectSource() {
  stopBridge();
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (socket) {
    const current = socket;
    socket = null;
    current.onclose = null;
    try {
      current.close();
    } catch {
      /* already gone */
    }
  }
  source.connected = false;
}

function connectSource() {
  disconnectSource();
  source.type = config.source.type;
  source.url = config.source.url;

  if (config.source.type === "bridge") {
    startBridge();
    broadcastState();
    return;
  }

  if (config.source.type !== "tikfinity") {
    source.error = "";
    broadcastState();
    return;
  }

  const ws = new WebSocket(config.source.url);
  socket = ws;

  ws.addEventListener("open", () => {
    retryDelay = 1000;
    source.connected = true;
    source.error = "";
    pushLog("info", `Connected to ${config.source.url}`);
  });

  ws.addEventListener("message", (message) => {
    let payload: unknown;
    try {
      const text =
        typeof message.data === "string" ? message.data : new TextDecoder().decode(message.data as ArrayBuffer);
      payload = JSON.parse(text);
    } catch {
      return;
    }
    const event = normalizeTikFinity(payload);
    if (event) ingest(event);
  });

  ws.addEventListener("error", () => {
    source.error = `Cannot reach ${config.source.url} — is TikFinity running and connected?`;
    broadcastState();
  });

  ws.addEventListener("close", () => {
    if (socket !== ws) return;
    socket = null;
    source.connected = false;
    broadcastState();
    retryTimer = setTimeout(connectSource, retryDelay);
    retryDelay = Math.min(retryDelay * 2, 15000);
  });

  broadcastState();
}

/* -------------------------------------------------------------------- http */

const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });

async function handleApi(request: Request, url: URL) {
  try {
    if (url.pathname === "/api/state" && request.method === "GET") return json(snapshot());

    if (url.pathname === "/api/config" && request.method === "POST") {
      const body = (await request.json()) as any;
      const next: Config = {
        ...config,
        source: { ...config.source, ...(body.source ?? {}) },
        minecraft: { ...config.minecraft, ...(body.minecraft ?? {}) },
        overlay: { ...config.overlay, ...(body.overlay ?? {}) },
      };
      if (!next.minecraft.password) next.minecraft.password = config.minecraft.password;
      if (!next.minecraft.key) next.minecraft.key = config.minecraft.key;

      const sourceChanged =
        next.source.type !== config.source.type ||
        next.source.url !== config.source.url ||
        next.source.handle !== config.source.handle ||
        next.source.bridgeCommand !== config.source.bridgeCommand;
      const rconChanged =
        next.minecraft.type !== config.minecraft.type ||
        next.minecraft.host !== config.minecraft.host ||
        next.minecraft.port !== config.minecraft.port ||
        next.minecraft.password !== config.minecraft.password ||
        next.minecraft.key !== config.minecraft.key;

      config = next;
      saveConfig(config);
      if (rconChanged) {
        resetRcon();
        resetServertap();
        resetHttpBridge();
      }
      if (sourceChanged) connectSource();
      pushLog("info", "Settings saved");
      broadcastState();
      return json(snapshot());
    }

    if (url.pathname === "/api/rules" && request.method === "POST") {
      const body = await request.json();
      rules = validateRules(body);
      saveRules(rules);
      pushLog("info", `Saved ${rules.length} rule${rules.length === 1 ? "" : "s"}`);
      broadcastState();
      return json(snapshot());
    }

    if (url.pathname === "/api/giftcommands" && request.method === "POST") {
      const body = await request.json();
      const list = Array.isArray(body) ? body : Array.isArray((body as any)?.commands) ? (body as any).commands : null;
      const cleaned = cleanGiftCommands(list);
      config.giftCommands = cleaned;
      saveConfig(config);
      pushLog("info", `Saved ${cleaned.length} gift command${cleaned.length === 1 ? "" : "s"}`);
      broadcastState();
      return json(snapshot());
    }

    if (url.pathname === "/api/profiles" && request.method === "GET") {
      return json({ profiles: listProfiles() });
    }

    if (url.pathname === "/api/profiles" && request.method === "POST") {
      const body = (await request.json()) as {
        name?: string;
        config?: Record<string, any>;
        rules?: unknown;
        giftCommands?: unknown;
      };
      const name = String(body.name ?? "").trim();
      if (!name) throw new Error("Profile name is required");

      // Snapshot exactly what the dashboard shows, including unsaved gift-command drafts.
      const incoming = body.config ?? {};
      const snapConfig: Config = {
        ...config,
        ...incoming,
        source: { ...config.source, ...(incoming.source ?? {}) },
        minecraft: { ...config.minecraft, ...(incoming.minecraft ?? {}) },
        overlay: { ...config.overlay, ...(incoming.overlay ?? {}) },
        giftCommands: body.giftCommands !== undefined
          ? cleanGiftCommands(body.giftCommands)
          : incoming.giftCommands !== undefined
            ? cleanGiftCommands(incoming.giftCommands)
            : config.giftCommands,
      };
      const snapRules = body.rules !== undefined ? validateRules(body.rules) : rules;
      const saved = saveProfile(name, snapConfig, snapRules);
      // Apply the snapshot to the active config so overlays/menus reflect it.
      config = {
        ...config,
        ...snapConfig,
        source: { ...config.source, ...snapConfig.source },
        minecraft: { ...config.minecraft, ...snapConfig.minecraft },
        overlay: { ...config.overlay, ...snapConfig.overlay },
        giftCommands: Array.isArray(snapConfig.giftCommands) ? snapConfig.giftCommands : config.giftCommands,
      };
      rules = snapRules.length > 0 ? snapRules : rules;
      saveConfig(config);
      saveRules(rules);
      pushLog("info", `Saved profile \"${saved.name}\"`);
      broadcastState();
      return json({ ok: true, profiles: listProfiles() });
    }

    if (url.pathname === "/api/profiles/load" && request.method === "POST") {
      const body = (await request.json()) as { id?: string };
      const id = String(body.id ?? "").trim();
      if (!id) throw new Error("Profile id is required");
      const loaded = loadProfile(id);
      config = {
        ...config,
        ...loaded.config,
        source: { ...config.source, ...loaded.config.source },
        minecraft: { ...config.minecraft, ...loaded.config.minecraft },
        overlay: { ...config.overlay, ...loaded.config.overlay },
        giftCommands: Array.isArray(loaded.config.giftCommands) ? loaded.config.giftCommands : config.giftCommands,
      };
      rules = loaded.rules.length > 0 ? loaded.rules : rules;
      saveConfig(config);
      saveRules(rules);
      resetRcon();
      resetServertap();
      resetHttpBridge();
      resetTikfinity();
      connectSource();
      pushLog("info", `Loaded profile \"${id}\"`);
      broadcastState();
      return json(snapshot());
    }

    if (url.pathname === "/api/profiles/delete" && request.method === "POST") {
      const body = (await request.json()) as { id?: string };
      const id = String(body.id ?? "").trim();
      if (!id) throw new Error("Profile id is required");
      deleteProfile(id);
      pushLog("info", `Deleted profile \"${id}\"`);
      return json({ ok: true, profiles: listProfiles() });
    }

    if (url.pathname === "/api/test" && request.method === "POST") {
      const body = await request.json();
      ingest(makeTestEvent(body));
      return json({ ok: true });
    }

    if (url.pathname === "/api/rcon" && request.method === "POST") {
      const body = (await request.json()) as { command?: string };
      const command = resolveRandomMonster(String(body.command ?? "").trim());
      if (!command && config.minecraft.type !== "servertap" && config.minecraft.type !== "tikfinity") throw new Error("Empty command");
      if (!config.minecraft.enabled) throw new Error("Enable Minecraft commands in the settings first");
      if (config.minecraft.type === "servertap") {
        if (!command) {
          const client = servertapClient();
          if (!client) throw new Error("ServerTap is off");
          await client.test();
          pushLog("rcon", "ServerTap connection OK");
          return json({ ok: true, output: "connected" });
        }
        const client = servertapClient();
        if (!client) throw new Error("ServerTap is off");
        const output = await client.send(command);
        pushLog("rcon", `> ${command}${output ? `\n${output}` : ""}`);
        return json({ ok: true, output });
      }

      if (config.minecraft.type === "http") {
        if (!command) {
          const client = httpBridgeClient();
          if (!client) throw new Error("HTTP bridge is off");
          await client.test();
          pushLog("rcon", "HTTP bridge connection OK");
          return json({ ok: true, output: "connected" });
        }
        const client = httpBridgeClient();
        if (!client) throw new Error("HTTP bridge is off");
        const output = await client.send(command);
        pushLog("rcon", `> ${command}${output ? `\n${output}` : ""}`);
        return json({ ok: true, output });
      }

      if (config.minecraft.type === "tikfinity") {
        const client = tikfinityClient();
        if (!client) throw new Error("TikFinity mod is off");
        if (!command) {
          const info = await client.info();
          pushLog("rcon", `TikFinity mod OK — ${info.name} ${info.version}${info.playerName ? ` (${info.playerName})` : ""}`);
          return json({ ok: true, output: `connected — ${info.name} ${info.version}` });
        }
        const output = await client.send(command);
        pushLog("rcon", `> ${command}${output ? `\n${output}` : ""}`);
        return json({ ok: true, output });
      }
      if (!command) throw new Error("Empty command");
      const output = await rconClient()!.send(command);
      pushLog("rcon", `> ${command}${output ? `\n${output}` : ""}`);
      return json({ ok: true, output });
    }

    if (url.pathname === "/api/players" && request.method === "GET") {
      if (!config.minecraft.enabled) throw new Error("Enable Minecraft commands in the settings first");
      let output = "";
      try {
        if (config.minecraft.type === "servertap") {
          const client = servertapClient();
          if (!client) throw new Error("ServerTap is off");
          output = await client.send("list");
        } else if (config.minecraft.type === "http") {
          const client = httpBridgeClient();
          if (!client) throw new Error("HTTP bridge is off");
          output = await client.send("list");
        } else if (config.minecraft.type === "tikfinity") {
          const client = tikfinityClient();
          if (!client) throw new Error("TikFinity mod is off");
          const names = await client.players();
          return json({ players: names, output: names.join(", ") });
        } else {
          const client = rconClient();
          if (!client) throw new Error("RCON is off");
          output = await client.send("list");
        }
      } catch (error) {
        return json({ players: [], output: (error as Error).message, error: (error as Error).message });
      }
      // Parse "There are X of a max of Y players online: a, b, c"
      const players: string[] = [];
      const colon = output.indexOf(":");
      if (colon >= 0) {
        const after = output.slice(colon + 1).trim();
        if (after && !/no players/i.test(after)) {
          for (const part of after.split(/[\s,]+/)) {
            const name = part.trim().replace(/^\[|\]$/g, "");
            if (name) players.push(name);
          }
        }
      }
      return json({ players, output });
    }

    if (url.pathname === "/api/reset" && request.method === "POST") {
      Object.assign(totals, { coins: 0, gifts: 0, comments: 0, likes: 0, follows: 0, shares: 0, viewers: 0 });
      gifters.clear();
      likers.clear();
      feed.length = 0;
      lastRepeat.clear();
      cooldowns.clear();
      pushLog("info", "Session stats reset");
      return json(snapshot());
    }

    return json({ error: "Not found" }, 404);
  } catch (error) {
    return json({ error: (error as Error).message }, 400);
  }
}

const PAGES: Record<string, string> = { "/": "index.html", "/overlay": "overlay.html", "/menu": "menu.html" };

async function serveStatic(pathname: string) {
  const relative = PAGES[pathname] ?? pathname.replace(/^\/+/, "");
  if (!relative || relative.includes("..")) return new Response("Not found", { status: 404 });

  const file = Bun.file(join(PUBLIC_DIR, relative));
  if (!(await file.exists())) return new Response("Not found", { status: 404 });
  return new Response(file, { headers: { "cache-control": "no-store" } });
}

/* ------------------------------------------------------------------ server */

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: config.port,
  async fetch(request, srv) {
    const url = new URL(request.url);

    if (url.pathname === "/ws") {
      const role = url.searchParams.get("role") === "overlay" ? "overlay" : "dash";
      if (srv.upgrade(request, { data: { role } })) return;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }

    if (url.pathname.startsWith("/api/")) return handleApi(request, url);
    return serveStatic(url.pathname);
  },
  websocket: {
    open(ws) {
      const role = (ws.data as { role: string }).role === "overlay" ? "overlay" : "dash";
      ws.subscribe(role);
      ws.send(JSON.stringify({ kind: "state", state: snapshot() }));
    },
    message() {
      /* the browser only listens; mutations go through the REST API */
    },
  },
});

console.log(`\n  Adi Tiktok Interactives  →  http://127.0.0.1:${config.port}`);
console.log(`  Overlay (OBS browser source)  →  http://127.0.0.1:${config.port}/overlay`);
console.log(`  Gift menu (OBS browser source)  →  http://127.0.0.1:${config.port}/menu\n`);

connectSource();

const shutdown = () => {
  disconnectSource();
  resetRcon();
  resetServertap();
  resetHttpBridge();
  server.stop();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
