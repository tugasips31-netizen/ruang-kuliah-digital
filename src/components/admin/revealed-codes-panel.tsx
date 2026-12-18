"use client";

import { useState } from "react";
import { Check, Copy, Eye, EyeOff, MessageCircle } from "lucide-react";

type Revealed = { id: string; raw: string; role: string; note: string | null; course_name: string | null };

function buildMessage(item: Revealed) {
  const who = item.note ? item.note : "Pengguna";
  return "Halo " + who + ",\n\nBerikut kode akses Ruang Kuliah Digital Anda:\nNama: " + who + "\nKode akses: " + item.raw + "\n\nGunakan nama dan kode akses ini untuk masuk. Jaga kerahasiaan kode ini.";
}

export function RevealedCodesPanel({ codes }: { codes: Revealed[] }) {
  const [show, setShow] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(text: string, key: string) {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(null), 1500); } catch {}
  }

  return (
    <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
      {codes.map((code) => {
        const visible = show[code.id] ?? true;
        const msg = buildMessage(code);
        const wa = "https://wa.me/?text=" + encodeURIComponent(msg);
        return (
          <div key={code.id} className="rounded-xl border border-line bg-surface-2 px-3 py-3">
            <p className="truncate text-[0.66rem] font-medium text-muted">{code.note ?? code.role}{code.course_name ? " · " + code.course_name : ""}</p>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 flex-1 select-all rounded-lg bg-surface px-2 py-1.5 font-mono text-[0.95rem] font-bold tracking-[0.14em] text-ink">
                {visible ? code.raw : "••••-••••-••••"}
              </code>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setShow((s) => ({ ...s, [code.id]: !visible }))} aria-label={visible ? "Sembunyikan" : "Tampilkan"}>
                {visible ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => copy(code.raw, code.id)}>
                {copied === code.id ? <Check size={13} /> : <Copy size={13} />} {copied === code.id ? "Tersalin" : "Salin kode"}
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => copy(msg, "m-" + code.id)}>
                {copied === ("m-" + code.id) ? <Check size={13} /> : <Copy size={13} />} Salin pesan
              </button>
              <a className="btn btn-soft btn-sm" href={wa} target="_blank" rel="noreferrer">
                <MessageCircle size={13} /> WhatsApp
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
}
