import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isPushConfigured, upsertSubscription } from "@/lib/push";

type IncomingSubscription = {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
};

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!await isPushConfigured()) {
    return NextResponse.json(
      { ok: false, error: "push-not-configured" },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as IncomingSubscription | null;
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  const p256dh = typeof body?.keys?.p256dh === "string" ? body.keys.p256dh : "";
  const auth = typeof body?.keys?.auth === "string" ? body.keys.auth : "";

  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  await upsertSubscription(
    user.id,
    { endpoint, keys: { p256dh, auth } },
    request.headers.get("user-agent"),
  );

  return NextResponse.json({ ok: true });
}
