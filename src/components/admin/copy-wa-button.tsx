"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";

export function CopyWaButton({ name, phone, codeHint }: { name: string; phone?: string | null; codeHint?: string | null }) {
  const [copied, setCopied] = useState(false);
  const waNumber = (phone || "").replace(/[^0-9]/g, "");
  const msg = "Halo " + name + ",\n\nBerikut info akses Ruang Kuliah Digital Anda:\nNama: " + name + "\nKode akses: (gunakan kode yang diberikan admin; jika lupa, minta kode baru)" + (codeHint ? "\nPetunjuk kode: " + codeHint : "") + "\n\nJika lupa kode, buka menu \"Lupa Kode Akses?\" di halaman masuk.";
  async function copy() {
    try { await navigator.clipboard.writeText(msg); setCopied(true); setTimeout(()=>setCopied(false), 1500); } catch {}
  }
  return (
    <div className="flex items-center gap-1">
      <button type="button" className="icon-btn h-8 w-8" title="Salin pesan WA" onClick={copy}>
        {copied ? <Check size={13} /> : <Copy size={13} />}
      </button>
      {waNumber ? (
        <a className="icon-btn h-8 w-8" title="WhatsApp" target="_blank" rel="noreferrer" href={"https://wa.me/" + waNumber + "?text=" + encodeURIComponent(msg)}>
          <MessageCircle size={13} />
        </a>
      ) : null}
    </div>
  );
}
