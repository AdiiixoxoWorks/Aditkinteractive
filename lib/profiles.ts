import { join } from "node:path";
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import type { Config } from "./config";
import type { Rule } from "./rules";

const PROFILES_DIR = join(import.meta.dir, "..", "data", "profiles");
mkdirSync(PROFILES_DIR, { recursive: true });

const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

export type ProfileMeta = { id: string; name: string; savedAt: number };
export type ProfileSnapshot = { src: string; config: Config; rules: Rule[] };

function slug(name: string): string {
  const cleaned = name.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!cleaned || !SLUG_RE.test(cleaned)) throw new Error("Profile name must contain letters or numbers");
  return cleaned;
}

function profilePath(id: string): string {
  if (!SLUG_RE.test(id)) throw new Error("Invalid profile id");
  return join(PROFILES_DIR, `${id}.json`);
}

export function listProfiles(): ProfileMeta[] {
  const out: ProfileMeta[] = [];
  for (const file of readdirSync(PROFILES_DIR)) {
    if (!file.endsWith(".json")) continue;
    try {
      const data = JSON.parse(readFileSync(join(PROFILES_DIR, file), "utf8"));
      out.push({
        id: file.replace(/\.json$/, ""),
        name: String(data?.name ?? file.replace(/\.json$/, "")),
        savedAt: Number(data?.savedAt ?? 0),
      });
    } catch {
      // skip broken profile files
    }
  }
  return out.sort((a, b) => b.savedAt - a.savedAt);
}

export function saveProfile(name: string, config: Config, rules: Rule[]): ProfileMeta {
  const id = slug(name);
  const savedAt = Date.now();
  writeFileSync(profilePath(id), JSON.stringify({ name: name.trim(), savedAt, config, rules }, null, 2) + "\n");
  return { id, name: name.trim(), savedAt };
}

export function loadProfile(id: string): ProfileSnapshot {
  const data = JSON.parse(readFileSync(profilePath(id), "utf8")) as { config?: Config; rules?: Rule[] };
  if (!data?.config || typeof data.config !== "object") throw new Error("Profile is empty or invalid");
  return { src: id, config: data.config, rules: Array.isArray(data.rules) ? data.rules : [] };
}

export function deleteProfile(id: string): void {
  unlinkSync(profilePath(id));
}