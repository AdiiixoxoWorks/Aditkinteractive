import type { EventKind, LiveEvent } from "./normalize";

export type Action =
  | { type: "alert"; text: string; durationMs?: number; accent?: string }
  | { type: "tts"; text: string }
  | { type: "rcon"; command: string }
  | { type: "webhook"; url: string; text?: string };

export type Rule = {
  id: string;
  name?: string;
  enabled?: boolean;
  on: EventKind | "any";
  match?: {
    giftName?: string;
    minCoins?: number;
    minCount?: number;
    keyword?: string;
  };
  cooldownMs?: number;
  userCooldownMs?: number;
  actions: Action[];
};

const KINDS = new Set([
  "gift",
  "comment",
  "like",
  "follow",
  "share",
  "subscribe",
  "member",
  "viewers",
  "unknown",
  "any",
]);

export function matches(rule: Rule, event: LiveEvent): boolean {
  if (rule.enabled === false) return false;
  if (rule.on !== "any" && rule.on !== event.kind) return false;

  const match = rule.match ?? {};
  if (match.giftName && event.gift.toLowerCase() !== match.giftName.toLowerCase()) return false;
  if (typeof match.minCoins === "number" && event.coins < match.minCoins) return false;
  if (typeof match.minCount === "number" && event.count < match.minCount) return false;
  if (match.keyword && !event.comment.toLowerCase().includes(match.keyword.toLowerCase())) return false;

  return true;
}

/** Replaces {user} {gift} {count} {coins} {comment} (and any extra keys) in alert text, TTS lines and commands. */
export function fill(template: string, event: LiveEvent, extras?: Record<string, string>): string {
  let out = template
    .replaceAll("{user}", event.user)
    .replaceAll("{gift}", event.gift)
    .replaceAll("{count}", String(event.count))
    .replaceAll("{coins}", String(event.coins))
    .replaceAll("{comment}", event.comment);
  if (extras) for (const [key, value] of Object.entries(extras)) out = out.replaceAll(`{${key}}`, value);
  return out;
}

/** Validates a rules array coming from the dashboard before it is saved. */
export function validateRules(input: unknown): Rule[] {
  const list = Array.isArray(input)
    ? input
    : Array.isArray((input as any)?.rules)
      ? (input as any).rules
      : null;

  if (!list) throw new Error("Rules must be an array, or { rules: [...] }");

  return list.map((rule: any, index: number) => {
    if (!rule || typeof rule !== "object") throw new Error(`Rule #${index + 1} is not an object`);
    if (!rule.id || typeof rule.id !== "string") throw new Error(`Rule #${index + 1} needs a string "id"`);
    if (!KINDS.has(rule.on)) throw new Error(`Rule "${rule.id}" has an invalid "on": ${rule.on}`);
    if (!Array.isArray(rule.actions) || rule.actions.length === 0) {
      throw new Error(`Rule "${rule.id}" needs at least one action`);
    }

    for (const action of rule.actions) {
      if (!action || typeof action !== "object") throw new Error(`Rule "${rule.id}" has an invalid action`);
      switch (action.type) {
        case "alert":
          if (typeof action.text !== "string") throw new Error(`Rule "${rule.id}": alert needs "text"`);
          break;
        case "tts":
          if (typeof action.text !== "string") throw new Error(`Rule "${rule.id}": tts needs "text"`);
          break;
        case "rcon":
          if (typeof action.command !== "string") throw new Error(`Rule "${rule.id}": rcon needs "command"`);
          break;
        case "webhook":
          if (typeof action.url !== "string" || !action.url.startsWith("http")) {
            throw new Error(`Rule "${rule.id}": webhook needs an http(s) "url"`);
          }
          break;
        default:
          throw new Error(`Rule "${rule.id}": unknown action type "${action.type}"`);
      }
    }

    return rule as Rule;
  });
}

export const DEFAULT_RULES: Rule[] = [
  {
    id: "rose-tnt",
    name: "Rose drops TNT",
    on: "gift",
    match: { giftName: "Rose" },
    cooldownMs: 1500,
    actions: [
      { type: "alert", text: "💥 {user} sent {count}× {gift} — TNT incoming!" },
      { type: "rcon", command: "execute at @p run summon minecraft:tnt ~ ~6 ~" },
    ],
  },
  {
    id: "big-gift",
    name: "Big gift (100+ coins)",
    on: "gift",
    match: { minCoins: 100 },
    cooldownMs: 1000,
    actions: [
      { type: "alert", text: "🔥 {user} dropped {gift} ({coins} coins)", accent: "#25f4ee" },
      { type: "tts", text: "Thank you {user} for {count} {gift}!" },
    ],
  },
  {
    id: "follow-thanks",
    name: "Thank new followers",
    on: "follow",
    actions: [
      { type: "alert", text: "💚 {user} just followed" },
      { type: "tts", text: "Thanks for the follow, {user}" },
    ],
  },
  {
    id: "tts-command",
    name: "Chat !tts reads the comment",
    on: "comment",
    match: { keyword: "!tts" },
    cooldownMs: 3000,
    userCooldownMs: 30000,
    actions: [{ type: "tts", text: "{comment}" }],
  },
];
