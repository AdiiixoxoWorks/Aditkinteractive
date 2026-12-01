#!/usr/bin/env python3
"""Streams TikTok LIVE events to Adi Tiktok Interactives as JSON lines.

    .venv/bin/python scripts/tiktok_bridge.py <handle>
    .venv/bin/python scripts/tiktok_bridge.py --demo      # fake events, no TikTok

Writes one object per line on stdout:

    {"event": "gift", "data": {...}}

The shape mirrors TikTok-Live-Connector payloads, which is what lib/normalize.ts
expects, so this bridge is just another event source for the same rule engine.
Diagnostics go to stderr; stdout carries events only.

Install (macOS/Linux):
    uv venv .venv --python 3.12
    uv pip install --python .venv/bin/python TikTokLive
"""

from __future__ import annotations

import asyncio
import json
import sys
from types import SimpleNamespace

DEMO = "--demo" in sys.argv


def emit(event_name: str, data: dict) -> None:
    sys.stdout.write(json.dumps({"event": event_name, "data": data}, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def note(message: str) -> None:
    sys.stderr.write(f"{message}\n")
    sys.stderr.flush()


def user_payload(user) -> dict:
    if user is None:
        return {"uniqueId": "unknown"}

    avatar = ""
    thumb = getattr(user, "avatar_thumb", None)
    urls = getattr(thumb, "url_list", None) or []
    if urls:
        avatar = urls[0]

    return {
        "uniqueId": getattr(user, "unique_id", "") or "unknown",
        "nickname": getattr(user, "nickname", "") or "",
        "userId": str(getattr(user, "user_id", "") or ""),
        "profilePictureUrl": avatar,
    }


# --------------------------------------------------------------------- demo

def run_demo() -> None:
    note("demo mode: emitting fake events every 2s")
    demo_events = [
        ("gift", {"giftDetails": {"giftName": "Rose", "diamondCount": 1}, "repeatCount": 4, "repeatEnd": True}),
        ("chat", {"comment": "!tts hello from the bridge"}),
        ("like", {"likeCount": 25, "totalLikeCount": 900}),
        ("follow", {}),
        ("gift", {"giftDetails": {"giftName": "Galaxy", "diamondCount": 1200}, "repeatCount": 1, "repeatEnd": True}),
        ("roomUser", {"viewerCount": 137}),
    ]

    index = 0
    while True:
        name, payload = demo_events[index % len(demo_events)]
        index += 1
        data = {"user": {"uniqueId": f"demo_viewer{index}", "nickname": f"Demo {index}", "userId": str(index)}}
        data.update(payload)
        emit(name, data)
        import time

        time.sleep(2)


# --------------------------------------------------------------------- live

def run_live(handle: str) -> None:
    try:
        from TikTokLive import TikTokLiveClient
        from TikTokLive.events import (
            CommentEvent,
            ConnectEvent,
            DisconnectEvent,
            FollowEvent,
            GiftEvent,
            JoinEvent,
            LikeEvent,
            RoomUserSeqEvent,
            ShareEvent,
        )
    except Exception as error:  # noqa: BLE001 - surfaced to the app
        note(f"TikTokLive is not installed: {error}")
        note("run: uv pip install --python .venv/bin/python TikTokLive")
        raise SystemExit(1)

    client = TikTokLiveClient(unique_id=handle)

    @client.on(ConnectEvent)
    async def _on_connect(event: ConnectEvent) -> None:
        note(f"connected to @{handle}")
        emit("liveStatusChange", {"status": "connected", "uniqueId": handle})

    @client.on(DisconnectEvent)
    async def _on_disconnect(event: DisconnectEvent) -> None:
        note("disconnected")
        emit("liveStatusChange", {"status": "disconnected"})

    @client.on(CommentEvent)
    async def _on_comment(event: CommentEvent) -> None:
        emit("chat", {"user": user_payload(event.user), "comment": event.content or ""})

    @client.on(GiftEvent)
    async def _on_gift(event: GiftEvent) -> None:
        gift = event.gift
        emit(
            "gift",
            {
                "user": user_payload(event.user),
                "giftId": getattr(event, "gift_id", None),
                "repeatCount": max(1, getattr(event, "repeat_count", 1) or 1),
                "repeatEnd": bool(getattr(event, "repeat_end", True)),
                "giftDetails": {
                    "giftName": getattr(gift, "name", "Gift") if gift else "Gift",
                    "diamondCount": getattr(gift, "diamond_count", 0) if gift else 0,
                },
            },
        )

    @client.on(LikeEvent)
    async def _on_like(event: LikeEvent) -> None:
        emit(
            "like",
            {
                "user": user_payload(event.user),
                "likeCount": getattr(event, "count", 1),
                "totalLikeCount": getattr(event, "total", 0),
            },
        )

    @client.on(FollowEvent)
    async def _on_follow(event: FollowEvent) -> None:
        emit("follow", {"user": user_payload(event.user)})

    @client.on(ShareEvent)
    async def _on_share(event: ShareEvent) -> None:
        emit("share", {"user": user_payload(event.user)})

    @client.on(JoinEvent)
    async def _on_join(event: JoinEvent) -> None:
        emit("member", {"user": user_payload(event.user)})

    @client.on(RoomUserSeqEvent)
    async def _on_viewers(event: RoomUserSeqEvent) -> None:
        emit("roomUser", {"viewerCount": getattr(event, "total", 0) or getattr(event, "total_user", 0)})

    note(f"connecting to @{handle} …")

    async def main() -> None:
        while True:
            try:
                await client.connect()
                await asyncio.Event().wait()
            except Exception as error:  # noqa: BLE001 - keep the bridge alive
                note(f"connection error: {error}")
                emit("liveStatusChange", {"status": "error", "message": str(error)[:300]})
                await asyncio.sleep(10)

    asyncio.run(main())


def main() -> None:
    if DEMO:
        run_demo()
        return

    handle = next((arg for arg in sys.argv[1:] if not arg.startswith("-")), "")
    if not handle:
        note("usage: tiktok_bridge.py <tiktok_handle>")
        note("       tiktok_bridge.py --demo")
        raise SystemExit(1)

    run_live(handle.lstrip("@"))


if __name__ == "__main__":
    main()
