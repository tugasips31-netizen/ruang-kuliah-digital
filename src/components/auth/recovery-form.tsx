"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Mail, UserRound } from "lucide-react";
import { submitRecoveryRequestAction } from "@/lib/actions/recovery";
import { initialActionState } from "@/lib/action-state";
import Link from "next/link";

export function RecoveryForm() {
  const [state, formAction, pending] = useActionState(submitRecoveryRequestAction, initialActionState);

  return (
    <form action={formAction} className="space-y-4">
      {state.message ? (
        <div className={state.ok ? "flex items-start gap-2 rounded-xl border border-success/25 bg-success-soft px-3.5 py-2.5 text-xs leading-relaxed text-ink" : "flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs leading-relaxed text-ink"}>
          {state.ok ? <CheckCircle2 size={15} className="mt-0.5 flex-none text-success" /> : <AlertCircle size={15} className="mt-0.5 flex-none text-danger" />}
          <span>{state.message}</span>
        </div>
      ) : null}

      <div>
        <label htmlFor="full_name" className="label">Nama lengkap</label>
        <div className="relative">
          <UserRound size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input id="full_name" name="full_name" required className="field pl-9" placeholder="Nama sesuai akun" autoComplete="name" />
        </div>
      </div>

      <div>
        <label htmlFor="contact" className="label">Email / nomor WhatsApp terdaftar</label>
        <div className="relative">
          <Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input id="contact" name="contact" required className="field pl-9" placeholder="email@contoh.com atau 08xxxxxxxxxx" />
        </div>
        <p className="mt-1.5 text-[0.7rem] leading-relaxed text-muted">Data akan dicocokkan dengan akun. Jika cocok, admin akan membuat kode baru.</p>
      </div>

      <button type="submit" disabled={pending} className="btn btn-primary btn-lg mt-1 w-full">
        {pending ? (<><Loader2 size={17} className="animate-spin" /> Mengirim permintaan…</>) : "Kirim permintaan pemulihan"}
      </button>

      <p className="text-center text-[0.72rem] text-muted">
        <Link href="/login" className="font-semibold text-primary hover:underline">Kembali ke halaman masuk</Link>
      </p>
    </form>
  );
}
