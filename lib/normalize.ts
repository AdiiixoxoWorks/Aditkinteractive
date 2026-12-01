export type EventKind =
  | "gift"
  | "comment"
  | "like"
  | "follow"
  | "share"
  | "subscribe"
  | "member"
  | "viewers"
  | "unknown";

export type LiveEvent = {
  kind: EventKind;
  user: string;
  userId: string;
  avatar: string;
  gift: string;
  count: number;
  coins: number;
  unitCoins: number;
  comment: string;
  ts: number;
  raw: unknown;
  test?: boolean;
};

const KIND_BY_NAME: Record<string, EventKind> = {
  chat: "comment",
  comment: "comment",
  gift: "gift",
  like: "like",
  follow: "follow",
  share: "share",
  subscribe: "subscribe",
  superfan: "subscribe",
  member: "member",
  roomuser: "viewers",
  viewers: "viewers",
  viewercount: "viewers",
};

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function num(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

/**
 * Accepts TikFinity's Event API envelope:
 *   { "event": "gift", "data": { ...TikTok-Live-Connector payload } }
 * Field names differ between connector versions, so every lookup is tolerant.
 */
export function normalizeTikFinity(payload: any): LiveEvent | null {
  if (!payload || typeof payload !== "object") return null;

  const name = String(payload.event ?? payload.type ?? "").trim();
  const kind = KIND_BY_NAME[name.toLowerCase()];
  if (!kind) return null;

  const data = payload.data ?? payload;
  if (!data || typeof data !== "object") return null;

  const user = data.user ?? data.userInfo ?? data.fromUser ?? {};
  const userId = str(user.userId ?? user.id ?? data.userId ?? data.user_id);
  const uniqueId = str(user.uniqueId ?? user.unique_id ?? user.username ?? data.uniqueId, "viewer");
  const avatar = str(user.profilePictureUrl ?? user.avatarThumb ?? user.avatar ?? user.profilePicture ?? "");

  const gift = data.gift ?? {};
  const detail = data.giftDetails ?? data.giftDetailsV2 ?? gift;

  let count = 1;
  if (kind === "like") count = Math.max(1, num(data.likeCount ?? data.count ?? data.like_count, 1));
  else if (kind === "gift") count = Math.max(1, num(data.repeatCount ?? data.repeat_count ?? gift.count ?? gift.combo, 1));
  else if (kind === "viewers") count = num(data.viewerCount ?? data.viewers ?? data.count);

  const unitCoins = num(
    data.diamondCount ?? detail.diamondCount ?? detail.diamond_count ?? gift.diamond_count ?? data.coins,
  );

  const giftName = str(
    data.giftName ?? detail.giftName ?? detail.name ?? gift.name ?? gift.slug ?? data.giftId,
    kind === "gift" ? "Gift" : "",
  );

  const comment = str(data.comment ?? data.content ?? data.text ?? data.message ?? "");

  return {
    kind,
    user: uniqueId,
    userId,
    avatar,
    gift: giftName,
    count,
    coins: kind === "gift" ? unitCoins * count : 0,
    unitCoins,
    comment,
    ts: Date.now(),
    raw: payload,
  };
}

/** Builds an event from the dashboard's simulate form. */
export function makeTestEvent(input: any): LiveEvent {
  const kind = (input?.kind ?? "gift") as EventKind;
  const count = Math.max(1, num(input?.count, 1));
  const unitCoins = Math.max(0, num(input?.coins, kind === "gift" ? 1 : 0));
  return {
    kind,
    user: str(input?.user, "testviewer"),
    userId: "test-user",
    avatar: "",
    gift: str(input?.gift, "Rose"),
    count,
    coins: unitCoins * count,
    unitCoins,
    comment: str(input?.comment, "hello chat"),
    ts: Date.now(),
    raw: { simulated: true, input },
    test: true,
  };
}
