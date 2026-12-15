import "server-only";

import { sendNotification, setVapidDetails } from "web-push";
import { must, newId, nowIso, sb } from "@/lib/db";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY ?? "";
const SUBJECT = process.env.VAPID_SUBJECT ?? "mailto:admin@kelas.ac.id";

let ready: boolean | null = null;

function configure(): boolean {
  if (ready !== null) return ready;
  if (!PUBLIC_KEY || !PRIVATE_KEY) { ready = false; return ready; }
  try { setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY); ready = true; } catch { ready = false; }
  return ready;
}

export function isPushConfigured(): boolean { return configure(); }
export function pushPublicKey(): string { return PUBLIC_KEY; }

export type PushPayload = { title: string; body?: string | null; url?: string | null; tag?: string | null; };

export async function savePushSubscription(
  userId: string,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  userAgent?: string | null,
) {
  const { data: existing } = await sb().from("push_subscriptions").select("id").eq("endpoint", subscription.endpoint).maybeSingle();
  if (existing?.id) {
    must(await sb().from("push_subscriptions").update({
      user_id: userId, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth, user_agent: userAgent ?? null,
    }).eq("id", existing.id), "update push sub");
  } else {
    must(await sb().from("push_subscriptions").insert({
      id: newId(), user_id: userId, endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh, auth: subscription.keys.auth, user_agent: userAgent ?? null, created_at: nowIso(),
    }), "insert push sub");
  }
}

export async function removePushSubscription(endpoint: string, userId?: string) {
  let q = sb().from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (userId) q = q.eq("user_id", userId);
  await q;
}

export async function sendPushToUsers(userIds: string[], payload: PushPayload) {
  if (!configure() || userIds.length === 0) return;
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return;
  const { data } = await sb().from("push_subscriptions").select("endpoint, p256dh, auth").in("user_id", unique);
  const subs = (data ?? []) as Array<{ endpoint: string; p256dh: string; auth: string }>;
  if (subs.length === 0) return;
  const body = JSON.stringify({
    title: payload.title,
    body: payload.body ?? "",
    url: payload.url ?? "/notifikasi",
    tag: payload.tag ?? "rkd",
  });
  await Promise.all(subs.map(async (sub) => {
    try {
      await sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, body, { TTL: 60 * 60 });
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await sb().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      } else {
        console.error("[push] delivery failed", status ?? error);
      }
    }
  }));
}

export async function countSubscriptions(userId: string): Promise<number> {
  const { count } = await sb().from("push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", userId);
  return count ?? 0;
}
export async function upsertSubscription(
  userId: string,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  userAgent?: string | null,
) { return savePushSubscription(userId, subscription, userAgent); }
export async function removeSubscription(userId: string, endpoint: string) { return removePushSubscription(endpoint, userId); }
