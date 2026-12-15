"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  UserRound,
} from "lucide-react";
import { loginAction } from "@/lib/actions/auth";
import { initialActionState } from "@/lib/action-state";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(
    loginAction,
    initialActionState,
  );
  const [showCode, setShowCode] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");

  return (
    <form action={formAction} className="space-y-4">
      {state.message ? (
        <div className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs leading-relaxed text-ink">
          <AlertCircle size={15} className="mt-0.5 flex-none text-danger" />
          <span>{state.message}</span>
        </div>
      ) : null}

      <div>
        <label htmlFor="name" className="label">
          Nama pengguna
        </label>
        <div className="relative">
          <UserRound
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            id="name"
            name="name"
            required
            autoComplete="username"
            placeholder="Nama lengkap"
            className="field pl-9"
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
      </div>

      <div>
        <label htmlFor="access_code" className="label">
          Kode akses
        </label>
        <div className="relative">
          <KeyRound
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            id="access_code"
            name="access_code"
            type={showCode ? "text" : "password"}
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="ABCD-EFGH-JKLM"
            className="field pl-9 pr-10 font-mono uppercase tracking-[0.14em]"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowCode((value) => !value)}
            className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-ink"
            aria-label={showCode ? "Sembunyikan kode akses" : "Tampilkan kode akses"}
          >
            {showCode ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <p className="mt-1.5 text-[0.7rem] leading-relaxed text-muted">
          Kode akses diberikan oleh admin / sekretaris kelas.
        </p>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="btn btn-primary btn-lg mt-1 w-full"
      >
        {pending ? (
          <>
            <Loader2 size={17} className="animate-spin" /> Memeriksa akun…
          </>
        ) : (
          "Masuk"
        )}
      </button>
    </form>
  );
}
