# Adi Tiktok Interactives

Turns TikTok LIVE events into on-stream actions:

```
event source            Adi Tiktok Interactives                targets
─────────────           ───────────                ───────
Python bridge  ─┐
TikFinity ws   ─┼──►  rules engine  ──►  OBS overlay (alerts, counters)
simulator      ─┘                     ──►  TTS (macOS `say` or browser)
                                      ──►  Minecraft RCON commands
```

TikTok has no public LIVE API, so this app never talks to TikTok itself. It reads events from a
source you pick, then runs your rules.

## On macOS (this setup)

Three things matter on a Mac:

- **TikFinity's desktop app is Windows-only**, and its local Event API needs that app. So the
  TikFinity socket path does not exist on macOS. Use the **Python bridge** instead — it is
  included and installed here (Python 3.12 in `.venv`, `TikTokLive` 7.0.1).
- **Asure.live is Windows-only too**, so it is not an option here.
- **TikTok LIVE Studio has a macOS build** (M1 or newer Intel Mac), and OBS runs natively on Mac
  with a TikTok stream key. Both accept a browser source, which is how the overlay reaches air.
- Browser-source speech synthesis is unreliable in OBS on Mac, so the default TTS engine is the
  system `say` command (`Spoken TTS` in the dashboard switches it back to the browser).

## Run

```bash
bun start            # http://127.0.0.1:8787
bun run selftest     # protocol + rule-engine self-test
```

Python bridge (already installed inside this folder):

```bash
uv venv .venv --python 3.12                      # only if .venv is missing
uv pip install --python .venv/bin/python TikTokLive
.venv/bin/python scripts/tiktok_bridge.py --demo  # sanity check, fake events
```

Dashboard: <http://127.0.0.1:8787> — Overlay (OBS browser source, 1920×1080, transparent):
<http://127.0.0.1:8787/overlay>

## Connect TikTok

### Python bridge (macOS / any OS)

1. Dashboard → source **Python bridge (Mac/PC)** → put your `@handle` in the box → **Save & connect**.
2. Adi Tiktok Interactives runs `.venv/bin/python scripts/tiktok_bridge.py <handle>` and reads one JSON event
   per line from it. Log lines from the bridge appear in the dashboard log.
3. The bridge itself prints a `connection error: …` line if TikTok refuses; it retries every 10s.
   TikTok changes break unofficial connectors regularly — if it fails for everyone, the library
   needs updating, not this app.

### TikFinity socket (Windows)

TikFinity Desktop re-broadcasts your LIVE on `ws://127.0.0.1:21213` (its **Event API** page).
Select **TikFinity socket**, keep the URL, **Save & connect**.

### Demo

No TikTok at all: the **Simulate an event** panel fires the real pipeline, so rules, overlay,
TTS and Minecraft commands are all testable offline.

## Connect Minecraft

In `server.properties` of a Java server:

```properties
enable-rcon=true
rcon.port=25575
rcon.password=change-me
```

Restart, then fill host/port/password in the dashboard, tick **Send commands to Minecraft**, save.
Bedrock has no RCON.

### Singleplayer NeoForge world (no dedicated server)

RCON does not exist in singleplayer. Install the **TikFiniTok** mod (NeoForge, matches your
Minecraft version) into your world's `mods/` folder, enable cheats in the world, then restart.
It starts a small ServerTap-compatible API on port 4567.

In the dashboard: **Minecraft → Connection: ServerTap (singleplayer mod)**, host `127.0.0.1`,
port `4567`, leave the key empty unless you set one, tick **Send commands to Minecraft**, save.
**Test connection** opens the WebSocket; **▶** sends a command (runs as you, fire-and-forget,
no reply). Commands are only valid as player commands, e.g. `/say hello` or `/summon`.

TikFiniTok download: https://www.curseforge.com/minecraft/mc-mods/tikfinitok

### Fabric 26.2 singleplayer (HTTP command bridge)

TikFiniTok is NeoForge-only. For a Fabric 26.2 singleplayer world, install a Fabric mod that
exposes a local HTTP command endpoint (POST `host:port/path` with `{ "command": "..." }`),
then in the dashboard choose **Minecraft → Connection: HTTP command bridge (Fabric / other mod)**,
set host/port/path/key to match that mod, enable, and save. **Test connection** sends a harmless
command; **▶** sends your command. The bridge runs the command as you (fire-and-forget unless
the mod returns output).

If you'd rather avoid mods entirely, run a dedicated Fabric/NeoForge server — vanilla dedicated
servers support RCON natively, so the **RCON (dedicated server)** mode works with no mod.

## Rules

Rules live in `data/rules.json` and are editable from the dashboard (cards or raw JSON).

```json
{
  "id": "rose-tnt",
  "name": "Rose drops TNT",
  "on": "gift",
  "match": { "giftName": "Rose", "minCoins": 1, "minCount": 1, "keyword": "!tts" },
  "cooldownMs": 1500,
  "userCooldownMs": 30000,
  "actions": [
    { "type": "alert", "text": "💥 {user} sent {count}× {gift}", "accent": "#fe2c55" },
    { "type": "tts", "text": "Thank you {user}" },
    { "type": "rcon", "command": "execute at @p run summon minecraft:tnt ~ ~6 ~" },
    { "type": "webhook", "url": "http://127.0.0.1:9000/hook", "text": "{user} sent {gift}" }
  ]
}
```

- `on`: `gift`, `comment`, `like`, `follow`, `share`, `subscribe`, `member`, `viewers`, `any`
- `match`: all fields optional; `giftName` is exact (case-insensitive), `keyword` is a substring
- placeholders: `{user}` `{gift}` `{count}` `{coins}` `{comment}`
- gift combos are de-duplicated: only the increase in `repeatCount` counts toward coins and rules

## Layout

| Path | Purpose |
| --- | --- |
| `server.ts` | HTTP/WebSocket server, event pipeline, rule execution |
| `lib/normalize.ts` | event payload → flat `LiveEvent` (tolerant to connector versions) |
| `lib/rules.ts` | rule schema, matching, placeholders, validation |
| `lib/rcon.ts` | Minecraft/Source RCON client (auth, queue, timeouts) |
| `lib/config.ts` | `data/config.json` + `data/rules.json` persistence |
| `scripts/tiktok_bridge.py` | TikTokLive → JSON lines event source |
| `public/` | dashboard and OBS overlay |

## Ideas to extend

- Points economy: persist coins/likes per viewer, let chat spend them.
- More actions: OBS scene switch (`obs-websocket-js`), sound files, Discord/Twitch alerts.
- More sources: anything that prints `{ "event": …, "data": … }` lines fits the bridge pipe.

## Notes

TikTok's terms do not allow unauthorized scraping or automation of LIVE data; the bridge reads
public LIVE events through an unofficial client. You are responsible for how you use
gift-triggered actions.
