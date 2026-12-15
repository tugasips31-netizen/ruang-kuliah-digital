"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BellOff,
  BellRing,
  CheckCircle2,
  Loader2,
  Smartphone,
} from "lucide-react";

type Status =
  | "checking"
  | "unsupported"
  | "denied"
  | "unconfigured"
  | "off"
  | "on"
  | "error";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }
  return output;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

export function PushToggle({
  publicKey,
  initiallyEnabled,
}: {
  publicKey: string;
  initiallyEnabled: boolean;
}) {
  const [status, setStatus] = useState<Status>("checking");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        if (!cancelled) setStatus("unsupported");
        return;
      }
      if (!publicKey) {
        if (!cancelled) setStatus("unconfigured");
        return;
      }
      try {
        const reg = await registration();
        const subscription = await reg.pushManager.getSubscription();
        if (!cancelled) setStatus(subscription ? "on" : "off");
      } catch {
        if (!cancelled) {
          setStatus(initiallyEnabled ? "on" : "off");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [publicKey, initiallyEnabled]);

  async function enable() {
    setMessage(null);
    if (!publicKey) {
      setStatus("unconfigured");
      return;
    }
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission === "denied") {
        setStatus("denied");
        return;
      }
      if (permission !== "granted") {
        setStatus("off");
        setMessage("Izin notifikasi belum diberikan.");
        return;
      }

      const reg = await registration();
      const existing = await reg.pushManager.getSubscription();
      const subscription =
        existing ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
        }));

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (data.error === "push-not-configured") {
          setStatus("unconfigured");
          return;
        }
        throw new Error(data.error ?? "Gagal mendaftarkan perangkat.");
      }
      setStatus("on");
      setMessage("Perangkat ini akan menerima notifikasi push.");
    } catch {
      setStatus("error");
      setMessage(
        "Tidak dapat mengaktifkan notifikasi. Pastikan situs dibuka lewat HTTPS atau localhost.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setMessage(null);
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const subscription = await reg?.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        }).catch(() => null);
        await subscription.unsubscribe();
      }
      setStatus("off");
      setMessage("Notifikasi push dimatikan untuk perangkat ini.");
    } catch {
      setStatus("error");
      setMessage("Tidak dapat mematikan notifikasi pada perangkat ini.");
    } finally {
      setBusy(false);
    }
  }

  const enabled = status === "on";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-2/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className={
              enabled
                ? "grid h-10 w-10 flex-none place-items-center rounded-xl bg-success-soft text-success"
                : "grid h-10 w-10 flex-none place-items-center rounded-xl bg-primary-soft text-primary"
            }
          >
            {enabled ? <BellRing size={19} /> : <BellOff size={19} />}
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">
              {enabled
                ? "Notifikasi push aktif di perangkat ini"
                : "Notifikasi push belum aktif"}
            </p>
            <p className="mt-0.5 text-[0.74rem] leading-relaxed text-muted">
              Pengingat tenggat, tugas baru, perubahan jadwal, dan pengumuman
              penting dikirim langsung ke perangkat Anda.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={enabled ? disable : enable}
          disabled={
            busy ||
            status === "checking" ||
            status === "unsupported" ||
            status === "unconfigured" ||
            status === "denied"
          }
          className={
            enabled
              ? "btn btn-outline btn-sm flex-none"
              : "btn btn-primary btn-sm flex-none"
          }
        >
          {busy || status === "checking" ? (
            <>
              <Loader2 size={14} className="animate-spin" /> Memproses…
            </>
          ) : enabled ? (
            <>
              <BellOff size={14} /> Matikan
            </>
          ) : (
            <>
              <BellRing size={14} /> Aktifkan
            </>
          )}
        </button>
      </div>

      {status === "unsupported" ? (
        <p className="flex items-start gap-2 text-[0.72rem] leading-relaxed text-muted">
          <AlertTriangle size={14} className="mt-0.5 flex-none text-warning" />
          Peramban ini belum mendukung Web Push. Coba Chrome, Edge, atau Firefox
          terbaru.
        </p>
      ) : null}

      {status === "unconfigured" ? (
        <p className="flex items-start gap-2 text-[0.72rem] leading-relaxed text-muted">
          <AlertTriangle size={14} className="mt-0.5 flex-none text-warning" />
          Kunci VAPID belum dikonfigurasi di server. Notifikasi dalam aplikasi
          tetap berjalan. Lihat README bagian Web Push untuk mengaktifkannya.
        </p>
      ) : null}

      {status === "denied" ? (
        <p className="flex items-start gap-2 text-[0.72rem] leading-relaxed text-muted">
          <AlertTriangle size={14} className="mt-0.5 flex-none text-danger" />
          Izin notifikasi diblokir. Buka pengaturan situs di peramban dan izinkan
          notifikasi, lalu muat ulang halaman ini.
        </p>
      ) : null}

      {message ? (
        <p
          className={
            status === "on" || status === "off"
              ? "flex items-start gap-2 text-[0.72rem] leading-relaxed text-success"
              : "flex items-start gap-2 text-[0.72rem] leading-relaxed text-muted"
          }
        >
          {status === "on" ? (
            <CheckCircle2 size={14} className="mt-0.5 flex-none" />
          ) : (
            <BellRing size={14} className="mt-0.5 flex-none" />
          )}
          {message}
        </p>
      ) : null}

      <p className="flex items-start gap-2 rounded-xl bg-surface-2 px-3.5 py-3 text-[0.7rem] leading-relaxed text-muted">
        <Smartphone size={14} className="mt-0.5 flex-none" />
        <span>
          Di ponsel, instal aplikasi ke layar utama lebih dulu (Android: menu
          Chrome → &ldquo;Instal aplikasi&rdquo;; iPhone: Safari → Bagikan →
          &ldquo;Tambah ke Layar Utama&rdquo;). Push hanya berjalan pada HTTPS
          atau localhost.
        </span>
      </p>
    </div>
  );
}
