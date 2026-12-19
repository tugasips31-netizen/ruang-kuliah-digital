"use client";

import { useState } from "react";
import { Check, Copy, Eye, EyeOff, Mail, MessageCircle, X } from "lucide-react";
import { mailtoHref, normalizeWaNumber, whatsappHref } from "@/lib/utils";

function buildMessage(name: string, code: string) {
  return `Hai, berikut kode akses untuk masuk ke Ruang Kuliah Digital.\n\nNama: ${name || "-"}\nKode Akses: ${code}\n\nSilakan masuk melalui tautan Ruang Kuliah Digital.`;
}

export function RevealedCodeCard({
  code,
  name,
  phone,
  email,
  closeHref = "/admin/pengguna",
}: {
  code: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  closeHref?: string;
}) {
  const [show, setShow] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);
  const msg = buildMessage(name || "Pengguna", code);
  const waNumber = normalizeWaNumber(phone);
  const waHref = whatsappHref(phone, msg);
  const mailHref = mailtoHref(email, "Kode Akses Ruang Kuliah Digital", msg);

  async function copy(text: string, key: string) {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(null), 1500); } catch {}
  }

  return (
    <div className="card overflow-hidden border-primary/30">
      <div className="flex flex-col gap-2 border-b border-line bg-primary-soft/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary"><Copy size={14} /></span>
            Kode akses {name ? `untuk ${name}` : "baru"} (aktif sekarang)
          </p>
          <p className="mt-0.5 text-xs text-muted">
            Salin/bagikan kode ini sekarang. Kode lama sudah tidak berlaku. Demi keamanan, kode asli tidak disimpan di database.
          </p>
        </div>
        <a href={closeHref} className="btn btn-primary btn-sm"><X size={14} /> Tutup</a>
      </div>
      <div className="space-y-4 p-5">
        <div>
          <p className="label">Kode akses</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-[220px] select-all rounded-xl bg-surface-2 px-4 py-3 font-mono text-lg font-bold tracking-[0.14em] text-ink">
              {show ? code : "•".repeat(Math.max(8, code.length))}
            </code>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShow((v) => !v)}>
              {show ? <EyeOff size={14} /> : <Eye size={14} />} {show ? "Sembunyikan" : "Tampilkan"}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => copy(code, "code")}>
              {copied === "code" ? <Check size={14} /> : <Copy size={14} />} {copied === "code" ? "Tersalin" : "Salin kode akses"}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => copy(msg, "msg")}>
            {copied === "msg" ? <Check size={14} /> : <Copy size={14} />} {copied === "msg" ? "Tersalin" : "Salin pesan untuk pengguna"}
          </button>
          <a className="btn btn-soft btn-sm" href={waHref} target="_blank" rel="noreferrer">
            <MessageCircle size={14} /> Kirim melalui WhatsApp
          </a>
          <a className="btn btn-outline btn-sm" href={mailHref}>
            <Mail size={14} /> Kirim melalui email
          </a>
        </div>
        <p className="text-[0.68rem] text-muted">
          {waNumber ? `WhatsApp tujuan: ${phone}` : "Nomor WhatsApp pengguna belum tersimpan (tautan WA tetap bisa dibuka tanpa nomor tujuan)."}
          {email ? ` · Email: ${email}` : " · Email belum tersimpan."}
        </p>
      </div>
    </div>
  );
}
