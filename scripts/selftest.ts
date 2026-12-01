import { createServer } from "node:net";
import { Rcon } from "../lib/rcon";
import { ServerTap } from "../lib/servertap";
import { HttpBridge } from "../lib/httpbridge";
import { normalizeTikFinity } from "../lib/normalize";
import { fill, matches, validateRules, DEFAULT_RULES } from "../lib/rules";

let failures = 0;

function check(name: string, condition: boolean, detail = "") {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

/* --------------------------------------------------- fake Minecraft server */

function fakeRcon(port: number, password: string) {
  return createServer((socket) => {
    let buffer = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 4) {
        const size = buffer.readInt32LE(0);
        if (buffer.length < 4 + size) break;
        const id = buffer.readInt32LE(4);
        const type = buffer.readInt32LE(8);
        const body = buffer.toString("utf8", 12, 4 + size - 2);
        buffer = buffer.subarray(4 + size);

        const reply = (replyId: number, replyType: number, text: string) => {
          const payload = Buffer.from(text, "utf8");
          const packet = Buffer.alloc(14 + payload.length);
          packet.writeInt32LE(10 + payload.length, 0);
          packet.writeInt32LE(replyId, 4);
          packet.writeInt32LE(replyType, 8);
          payload.copy(packet, 12);
          socket.write(packet);
        };

        if (type === 3) reply(body === password ? id : -1, 2, "");
        else if (type === 2) reply(id, 0, `executed: ${body}`);
      }
    });
  });
}

/* -------------------------------------------------------------- fake events */

const giftPayload = {
  event: "gift",
  data: {
    giftId: 5655,
    repeatCount: 3,
    repeatEnd: true,
    giftDetails: { giftName: "Rose", diamondCount: 1 },
    user: { uniqueId: "fan_one", userId: "1", nickname: "Fan One", profilePictureUrl: "https://example.com/a.jpg" },
  },
};

const chatPayload = {
  event: "chat",
  data: { comment: "!tts hi chat", user: { uniqueId: "chatter", userId: "2" } },
};

const likePayload = {
  event: "like",
  data: { likeCount: 42, totalLikeCount: 1000, user: { uniqueId: "liker", userId: "3" } },
};

async function main() {
  console.log("\nadi-tiktok-interactives self-test\n");

  console.log("normalize");
  const gift = normalizeTikFinity(giftPayload);
  check("gift parsed", !!gift && gift.kind === "gift");
  check("gift name from giftDetails", gift?.gift === "Rose", gift?.gift);
  check("gift repeat count", gift?.count === 3);
  check("gift unit coins", gift?.unitCoins === 1);
  check("gift user", gift?.user === "fan_one");
  check("avatar", gift?.avatar === "https://example.com/a.jpg");

  const chat = normalizeTikFinity(chatPayload);
  check("comment parsed", chat?.kind === "comment" && chat.comment === "!tts hi chat");

  const like = normalizeTikFinity(likePayload);
  check("like count", like?.kind === "like" && like.count === 42);

  check("unknown event ignored", normalizeTikFinity({ event: "liveStatusChange", data: {} }) === null);

  console.log("\nrules");
  const rule = DEFAULT_RULES.find((r) => r.id === "rose-tnt")!;
  check("rose rule matches rose", matches(rule, gift!));
  check("rose rule ignores other gift", !matches(rule, { ...gift!, gift: "Galaxy" }));
  check("disabled rule never matches", !matches({ ...rule, enabled: false }, gift!));
  check("keyword rule", matches(DEFAULT_RULES[3], chat!));
  check("placeholders", fill("{user} sent {gift} x{count}", gift!) === "fan_one sent Rose x3");
  check("validate accepts defaults", validateRules(DEFAULT_RULES).length === DEFAULT_RULES.length);
  check(
    "validate rejects bad action",
    (() => {
      try {
        validateRules([{ id: "x", on: "gift", actions: [{ type: "explode" }] }]);
        return false;
      } catch {
        return true;
      }
    })(),
  );

  console.log("\nrcon protocol");
  const port = 25599;
  const server = fakeRcon(port, "s3cret");
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));

  const client = new Rcon("127.0.0.1", port, "s3cret");
  const output = await client.send("say hello");
  check("command roundtrip", output === "executed: say hello", output);

  const second = await client.send("weather thunder");
  check("serialized second command", second === "executed: weather thunder", second);

  const wrong = new Rcon("127.0.0.1", port, "nope");
  let rejected = false;
  try {
    await wrong.send("say hi");
  } catch (error) {
    rejected = /auth/i.test((error as Error).message);
  }
  check("wrong password rejected", rejected);

  wrong.close();
  client.close();
  server.close();

  console.log("\nservertap protocol");
  const stPort = 25600;
  const stServer = Bun.serve({
    port: stPort,
    hostname: "127.0.0.1",
    fetch(req, srv) {
      if (srv.upgrade(req)) return;
      return new Response("ok");
    },
    websocket: {
      open(ws) {
        ws.send(JSON.stringify({ message: "hello from server", level: "INFO", timestampMillis: Date.now() }));
      },
      message(ws, msg) {
        const text = typeof msg === "string" ? msg : new TextDecoder().decode(msg as ArrayBuffer);
        ws.send(JSON.stringify({ message: `executed: ${text}`, level: "INFO", timestampMillis: Date.now() }));
      },
    },
  });

  const stClient = new ServerTap("127.0.0.1", stPort, "");
  try {
    await stClient.test();
    check("servertap connect", true);
    const out = await stClient.send("say hi");
    check("servertap roundtrip", out.includes("executed: say hi"), out);
  } catch (error) {
    check("servertap connect", false, (error as Error).message);
  }
  stClient.close();
  stServer.stop();

  console.log("\nhttp bridge protocol");
  const hbPort = 25602;
  const hbServer = Bun.serve({
    port: hbPort,
    hostname: "127.0.0.1",
    async fetch(req) {
      if (req.method === "GET") return new Response("ok");
      const body = await req.json().catch(() => ({}));
      return Response.json({ output: `ran: ${body.command ?? ""}` });
    },
  });

  const hbClient = new HttpBridge("127.0.0.1", hbPort, "/command", "");
  try {
    await hbClient.test();
    check("http bridge connect", true);
    const out = await hbClient.send("say hi");
    check("http bridge roundtrip", out.includes("ran: say hi"), out);
  } catch (error) {
    check("http bridge connect", false, (error as Error).message);
  }
  hbServer.stop();

  console.log(failures === 0 ? "\nall checks passed\n" : `\n${failures} check(s) failed\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
