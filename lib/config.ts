import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_RULES, type Rule } from "./rules";

const DATA_DIR = join(import.meta.dir, "..", "data");
mkdirSync(DATA_DIR, { recursive: true });

const CONFIG_PATH = join(DATA_DIR, "config.json");
const RULES_PATH = join(DATA_DIR, "rules.json");

export type GiftCommand = { gift: string; command: string; player?: string; count?: number; label?: string };

export type Config = {
  port: number;
  source: {
    type: "demo" | "tikfinity" | "bridge";
    url: string;
    bridgeCommand: string;
    handle: string;
  };
  minecraft: { enabled: boolean; type: "rcon" | "servertap" | "http" | "tikfinity"; host: string; port: number; password: string; key: string; path: string; player: string };
  giftCommands: GiftCommand[];
  overlay: { tts: boolean; engine: "say" | "browser"; defaultDurationMs: number };
};

export const DEFAULT_CONFIG: Config = {
  port: 8787,
  source: {
    type: "demo",
    url: "ws://127.0.0.1:21213",
    bridgeCommand: ".venv/bin/python scripts/tiktok_bridge.py",
    handle: "",
  },
  minecraft: { enabled: false, type: "rcon", host: "127.0.0.1", port: 25575, password: "", key: "", path: "/command", player: "" },
  giftCommands: [],
  overlay: {
    tts: true,
    engine: process.platform === "darwin" ? "say" : "browser",
    defaultDurationMs: 4000,
  },
};

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function writeJson(path: string, value: unknown) {
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
}

export function loadConfig(): Config {
  const saved = readJson(CONFIG_PATH) as Partial<Config> | null;
  const config: Config = {
    ...DEFAULT_CONFIG,
    ...(saved ?? {}),
    source: { ...DEFAULT_CONFIG.source, ...(saved?.source ?? {}) },
    minecraft: { ...DEFAULT_CONFIG.minecraft, ...(saved?.minecraft ?? {}), type: (saved?.minecraft as any)?.type ?? DEFAULT_CONFIG.minecraft.type, key: (saved?.minecraft as any)?.key ?? "", path: (saved?.minecraft as any)?.path ?? DEFAULT_CONFIG.minecraft.path, player: (saved?.minecraft as any)?.player ?? "" },
    giftCommands: Array.isArray((saved as any)?.giftCommands) ? (saved as any).giftCommands : DEFAULT_CONFIG.giftCommands,
    overlay: { ...DEFAULT_CONFIG.overlay, ...(saved?.overlay ?? {}) },
  };
  writeJson(CONFIG_PATH, config);
  return config;
}

export function saveConfig(config: Config) {
  writeJson(CONFIG_PATH, config);
}

export function loadRules(): Rule[] {
  const saved = readJson(RULES_PATH);
  if (Array.isArray(saved) && saved.length > 0) return saved as Rule[];
  writeJson(RULES_PATH, DEFAULT_RULES);
  return DEFAULT_RULES;
}

export function saveRules(rules: Rule[]) {
  writeJson(RULES_PATH, rules);
}
