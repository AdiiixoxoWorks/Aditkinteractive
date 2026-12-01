/**
 * Generic HTTP command bridge for Fabric mods (and other tools) that expose a
 * local HTTP endpoint accepting `{ "command": "..." }`.
 *
 * Default convention: POST http://host:port/command  ->  { command }
 * Response may be JSON { output/result/message } or plain text.
 */
export class HttpBridge {
  constructor(
    private host: string,
    private port: number,
    private path: string,
    private key: string,
  ) {}

  private url(): string {
    const p = this.path.startsWith("/") ? this.path : `/${this.path}`;
    return `http://${this.host}:${this.port}${p}`;
  }

  async send(command: string): Promise<string> {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (this.key) headers["authorization"] = `Bearer ${this.key}`;

    const response = await fetch(this.url(), {
      method: "POST",
      headers,
      body: JSON.stringify({ command }),
    });

    const text = await response.text();
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);

    try {
      const parsed = JSON.parse(text);
      return String(parsed?.output ?? parsed?.result ?? parsed?.message ?? parsed?.response ?? text);
    } catch {
      return text;
    }
  }

  async test(): Promise<void> {
    // Reachability check: try a harmless GET on the base URL, fall back to POST test.
    try {
      const res = await fetch(`http://${this.host}:${this.port}/`, { method: "GET" });
      if (res.ok || res.status === 404) return;
    } catch {
      /* fall through */
    }
    await this.send("say adi-tiktok-interactives connection test");
  }
}