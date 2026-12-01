/**
 * TikFinity 2 mod client (singleplayer Fabric).
 *
 * The TikFinity 2 mod (https://github.com/onlyarial/tikfinity_mod) embeds a
 * small HTTP server inside the Minecraft client. It exposes:
 *   GET  /v1/server       -> JSON { name: "TikFinity Mod", version, playerName }
 *   POST /v1/server/exec  -> body `command=<url-encoded>` ; executes the
 *                          command as the local player (fire and forget).
 *
 * No authentication is required for the singleplayer mod.
 */
export class TikFinityMod {
  constructor(
    private host: string,
    private port: number,
  ) {}

  private base(): string {
    return `http://${this.host}:${this.port}`;
  }

  /** Returns the mod's server info (used for connection test + player name). */
  async info(): Promise<{ name: string; version: string; playerName: string | null }> {
    const response = await fetch(`${this.base()}/v1/server`);
    const text = await response.text();
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);
    let parsed: any = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(`Unexpected response: ${text.slice(0, 200)}`);
    }
    if (parsed?.name !== "TikFinity Mod") {
      throw new Error(`Not a TikFinity mod (got ${parsed?.name ?? "unknown"})`);
    }
    return {
      name: String(parsed.name),
      version: String(parsed.version ?? ""),
      playerName: parsed.playerName ? String(parsed.playerName) : null,
    };
  }

  async send(command: string): Promise<string> {
    const response = await fetch(`${this.base()}/v1/server/exec`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: `command=${encodeURIComponent(command)}`,
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);
    return text.trim() || "OK";
  }

  async test(): Promise<void> {
    await this.info();
  }

  async players(): Promise<string[]> {
    const info = await this.info();
    return info.playerName ? [info.playerName] : [];
  }
}