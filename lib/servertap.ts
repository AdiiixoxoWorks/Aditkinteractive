/**
 * Minimal ServerTap / TikFiniTok client.
 *
 * ServerTap exposes a WebSocket console at `ws://host:port/v1/ws/console`.
 * Sending a plain text message executes it on the server (singleplayer mods
 * run it as the local player and return no reply — fire and forget).
 *
 * Incoming messages are ServerTap log lines: { message, timestampMillis, level }.
 */
export class ServerTap {
  private ws: WebSocket | null = null;
  private connecting: Promise<void> | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private pendingLines: string[] = [];
  private pendingResolve: ((value: string) => void) | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private host: string,
    private port: number,
    private key: string,
  ) {}

  close() {
    this.ws?.close();
    this.ws = null;
    this.connecting = null;
    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    if (this.pendingResolve) {
      this.pendingResolve(this.pendingLines.join("\n"));
      this.pendingResolve = null;
    }
    this.pendingLines = [];
  }

  /** Sends one command, serialized behind any command already in flight. */
  send(command: string): Promise<string> {
    const run = () => this.do(command);
    const next = this.chain.then(run, run);
    this.chain = next.catch(() => undefined);
    return next;
  }

  private async do(command: string): Promise<string> {
    await this.connect();
    const ws = this.ws;
    if (!ws) throw new Error("ServerTap not connected");

    return new Promise<string>((resolve) => {
      this.pendingLines = [];
      this.pendingResolve = (value) => {
        this.pendingResolve = null;
        if (this.pendingTimer) {
          clearTimeout(this.pendingTimer);
          this.pendingTimer = null;
        }
        resolve(value);
      };

      // Collect any reply/log lines for a short window, then resolve.
      this.pendingTimer = setTimeout(() => {
        if (this.pendingResolve) {
          const r = this.pendingResolve;
          this.pendingResolve = null;
          this.pendingTimer = null;
          r(this.pendingLines.join("\n"));
        }
      }, 400);

      try {
        ws.send(command);
      } catch (error) {
        if (this.pendingResolve) {
          const r = this.pendingResolve;
          this.pendingResolve = null;
          if (this.pendingTimer) {
            clearTimeout(this.pendingTimer);
            this.pendingTimer = null;
          }
          r("");
        }
        throw error;
      }
    });
  }

  private connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    if (this.connecting) return this.connecting;

    this.connecting = new Promise<void>((resolve, reject) => {
      const url = `ws://${this.host}:${this.port}/v1/ws/console`;
      const headers: Record<string, string> = {};
      if (this.key) headers["Cookie"] = `x-servertap-key=${this.key}`;

      let settled = false;
      const ws = new WebSocket(url, { headers } as any);

      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        this.ws = null;
        this.connecting = null;
        ws.close();
        reject(error);
      };

      const timer = setTimeout(() => fail(new Error("ServerTap connect timeout")), 5000);

      ws.onopen = () => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        this.ws = ws;
        this.connecting = null;

        ws.onmessage = (message) => {
          let text = "";
          try {
            const data = typeof message.data === "string" ? message.data : new TextDecoder().decode(message.data as ArrayBuffer);
            try {
              const parsed = JSON.parse(data);
              text = String(parsed?.message ?? data);
            } catch {
              text = data;
            }
          } catch {
            text = String(message.data);
          }
          if (text.trim()) this.pendingLines.push(text.trim());
        };

        ws.onclose = () => {
          this.ws = null;
        };

        ws.onerror = () => {
          /* handled by do() on next send */
        };

        resolve();
      };

      ws.onerror = () => {
        clearTimeout(timer);
        fail(new Error(`Cannot reach ServerTap at ${this.host}:${this.port} — is TikFiniTok installed and the world open?`));
      };
    });

    return this.connecting;
  }

  /** Opens and immediately closes, to verify reachability. */
  async test(): Promise<void> {
    await this.connect();
  }
}