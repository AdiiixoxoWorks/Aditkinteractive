import { Socket } from "node:net";

type Pending = {
  resolve: (value: string) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

/**
 * Minimal Minecraft / Source RCON client.
 *
 * Packet layout: int32 length | int32 id | int32 type | payload | 2 null bytes
 * type 3 = auth, type 2 = command (and the auth response), type 0 = response value.
 */
export class Rcon {
  private socket: Socket | null = null;
  private buffer = Buffer.alloc(0);
  private pending: Pending[] = [];
  private auth: { resolve: () => void; reject: (error: Error) => void } | null = null;
  private connecting: Promise<void> | null = null;
  private chain: Promise<unknown> = Promise.resolve();

  constructor(
    private host: string,
    private port: number,
    private password: string,
  ) {}

  close() {
    this.socket?.destroy();
    this.socket = null;
    this.connecting = null;
    this.auth?.reject(new Error("RCON connection closed"));
    this.auth = null;
    this.failAll(new Error("RCON connection closed"));
    this.buffer = Buffer.alloc(0);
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
    return new Promise<string>((resolve, reject) => {
      const entry: Pending = {
        resolve,
        reject,
        timer: setTimeout(() => {
          this.pending = this.pending.filter((p) => p !== entry);
          reject(new Error("RCON timeout"));
        }, 5000),
      };
      this.pending.push(entry);
      this.write(2, command);
    });
  }

  private connect(): Promise<void> {
    if (this.socket && !this.socket.destroyed) return Promise.resolve();
    if (this.connecting) return this.connecting;

    this.connecting = new Promise<void>((resolve, reject) => {
      const socket = new Socket();
      socket.setNoDelay(true);

      const fail = (error: Error) => {
        socket.destroy();
        this.socket = null;
        this.connecting = null;
        reject(error);
      };

      socket.once("error", fail);
      socket.connect(this.port, this.host, () => {
        socket.off("error", fail);
        socket.on("error", (error) => {
          this.socket = null;
          this.connecting = null;
          this.failAll(error);
        });
        socket.on("data", (chunk) => this.onData(chunk));
        socket.on("close", () => {
          this.socket = null;
          this.connecting = null;
          this.failAll(new Error("RCON socket closed"));
        });

        this.socket = socket;
        this.authenticate().then(
          () => {
            this.connecting = null;
            resolve();
          },
          (error) => fail(error as Error),
        );
      });
    });

    return this.connecting;
  }

  private authenticate(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.auth = null;
        reject(new Error("RCON auth timeout"));
      }, 5000);

      this.auth = {
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      };

      this.write(3, this.password);
    });
  }

  private write(type: number, body: string) {
    const payload = Buffer.from(body, "utf8");
    const packet = Buffer.alloc(14 + payload.length);
    packet.writeInt32LE(10 + payload.length, 0);
    packet.writeInt32LE(1, 4);
    packet.writeInt32LE(type, 8);
    payload.copy(packet, 12);
    packet.writeInt16LE(0, 12 + payload.length);
    this.socket?.write(packet);
  }

  private onData(chunk: Buffer) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    while (this.buffer.length >= 4) {
      const size = this.buffer.readInt32LE(0);
      if (size < 10 || this.buffer.length < 4 + size) break;
      const id = this.buffer.readInt32LE(4);
      const type = this.buffer.readInt32LE(8);
      const body = this.buffer.toString("utf8", 12, 4 + size - 2);
      this.buffer = this.buffer.subarray(4 + size);
      this.handle(id, type, body);
    }
  }

  private handle(id: number, type: number, body: string) {
    if (type === 2) {
      const auth = this.auth;
      if (!auth) return;
      this.auth = null;
      if (id === -1) auth.reject(new Error("RCON auth failed — check rcon.password"));
      else auth.resolve();
      return;
    }

    if (type === 0) {
      const entry = this.pending.shift();
      if (!entry) return;
      clearTimeout(entry.timer);
      entry.resolve(body);
    }
  }

  private failAll(error: Error) {
    const pending = this.pending;
    this.pending = [];
    for (const entry of pending) {
      clearTimeout(entry.timer);
      entry.reject(error);
    }
  }
}
