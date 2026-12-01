import { type NextRequest, NextResponse } from "next/server";
import { ALL_MARKETS, isHostBasedEnv } from "@/lib/market/market";
import { writeR2JSON } from "@/lib/r2-server";
import {
  isLittleBiggyUrl,
  normalizeLittleBiggyUrl,
} from "@/lib/tracking/littlebiggy";
import type { OutboundEvent } from "@/lib/tracking/outbound";

const MAX_BODY_CHARS = 2048;

function field(value: unknown, max: number): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const text = String(value).trim();
  return text ? text.slice(0, max) : undefined;
}

function isForeignOrigin(origin: string | null): boolean {
  if (!origin) return false;
  try {
    const host = new URL(origin).hostname;
    return !(host === "localhost" || isHostBasedEnv(host));
  } catch {
    return true;
  }
}

/**
 * POST /api/nav/resolve
 *
 * Outbound click event endpoint. Receives sendBeacon payloads
 * from the client when a user clicks through to a seller page.
 *
 * Named "nav/resolve" to avoid ad-blocker heuristics.
 *
 * Each event is written as its own R2 key, so concurrent requests cannot race.
 * The summary endpoint drains pending events into daily archives periodically.
 *
 * Key format: outbound/pending/{YYYY-MM-DD}/{uid}.json
 */
export async function POST(request: NextRequest) {
  if (isForeignOrigin(request.headers.get("origin"))) {
    return new NextResponse(null, { status: 204 });
  }

  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_CHARS) {
      return new NextResponse(null, { status: 204 });
    }
    const body = JSON.parse(raw) as Record<string, unknown>;

    const id = field(body.id, 64);
    const rawUrl = field(body.url, 300);
    const url = rawUrl ? normalizeLittleBiggyUrl(rawUrl) : undefined;
    if (!id || !url || !isLittleBiggyUrl(url)) {
      return new NextResponse(null, { status: 204 });
    }

    const mkt = field(body.mkt, 2)?.toUpperCase() ?? "";
    const ts = Number(body.ts);
    const now = Date.now();

    const event: OutboundEvent = {
      id,
      url,
      n: field(body.n, 200),
      sid: field(body.sid, 20),
      sn: field(body.sn, 80),
      c: field(body.c, 40),
      mkt: (ALL_MARKETS as string[]).includes(mkt) ? mkt : "GB",
      ts: Number.isFinite(ts) && Math.abs(now - ts) < 86_400_000 ? ts : now,
    };

    // Unique key per event — no read needed, no race possible
    const dateStr = new Date().toISOString().slice(0, 10);
    const uid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const key = `outbound/pending/${dateStr}/${uid}.json`;

    await writeR2JSON(key, event);

    console.log(`[nav] ${event.mkt} | ${event.id} → ${event.sn ?? "unknown"}`);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[nav] write error:", msg);
  }

  return new NextResponse(null, { status: 204 });
}
