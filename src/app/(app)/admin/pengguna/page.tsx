import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  Pencil,
  Plus,
  Power,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Unlock,
  UserCog,
  Users,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import {
  getPjCourseIds,
  listCourses,
  listUserAccounts,
} from "@/lib/data";
import {
  createAccountAction,
  deleteAccountAction,
  resetAccessCodeAction,
  toggleAccessCodeAction,
  toggleAccountActiveAction,
  unlockLoginAction,
  updateAccountAction,
} from "@/lib/actions/users";
import { listLoginLocks, peekRevealBatch } from "@/lib/codes";
import { ConfirmForm, ModalForm } from "@/components/ui/form";
import { UserAccountFields } from "@/components/forms/dynamic-fields";
import {
  Alert,
  Avatar,
  Badge,
  EmptyState,
  PageHeader,
  SearchForm,
  SectionCard,
  StatCard,
} from "@/components/ui/primitives";
import { ROLE_LABELS, formatDateTime, type Role } from "@/lib/utils";

export const metadata: Metadata = { title: "Pengguna & Akses" };

const ROLE_TONE: Record<Role, "primary" | "warning" | "success"> = {
  admin: "primary",
  pj: "warning",
  mahasiswa: "success",
};

type Search = Promise<{ q?: string; batch?: string; ok?: string; error?: string }>;

export default async function AdminUsersPage({ searchParams }: { searchParams: Search }) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q : undefined;
  const accounts = await listUserAccounts(query);
  const courses = await listCourses();
  const courseOptions = courses.map((course) => ({
    id: course.id,
    name: course.name,
    code: course.code ?? null,
  }));
  const counts = { total: accounts.length, admins: accounts.filter((a)=>a.role==='admin').length, pj: accounts.filter((a)=>a.role==='pj').length, mahasiswa: accounts.filter((a)=>a.role==='mahasiswa').length };
  const revealed = params.batch ? peekRevealBatch(params.batch, admin.id) : null;
  const lockedAccounts = await listLoginLocks();
  const pjCourseIdsMap = new Map<string, string[]>();
  for (const a of accounts) { if (a.role === 'pj') pjCourseIdsMap.set(a.id, await getPjCourseIds(a.id)); }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administrasi"
        title="Pengguna & Akses"
        description="Buat akun admin, PJ, dan mahasiswa. Setiap akun masuk dengan nama pengguna dan satu kode akses yang Anda kelola."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/kode-akses" className="btn btn-outline">
              <LockKeyhole size={15} /> Ganti kode saya
            </Link>
            <ModalForm
              title="Tambah akun pengguna"
              description="Kode akses dibuat otomatis dan hanya ditampilkan sekali setelah akun dibuat."
              action={createAccountAction}
              trigger={<><Plus size={15} /> Tambah pengguna</>}
              submitLabel="Buat akun & kode akses"
              wide
            >
              <UserAccountFields courses={courseOptions} />
            </ModalForm>
          </div>
        }
      />

      {params.ok === "unlock" ? (
        <Alert tone="success">
          <Unlock size={15} className="mr-1 inline" /> Kunci login berhasil dibuka. Pengguna dapat mencoba masuk lagi.
        </Alert>
      ) : null}
      {params.ok && params.ok !== "unlock" ? (
        <Alert tone="success">
          <CheckCircle2 size={15} className="mr-1 inline" /> Perubahan akun berhasil disimpan.
        </Alert>
      ) : null}
      {params.error ? (
        <Alert tone="danger">
          <AlertTriangle size={15} className="mr-1 inline" />{" "}
          {params.error === "self"
            ? "Anda tidak dapat menonaktifkan atau menghapus akun yang sedang dipakai."
            : params.error === "lastAdmin"
              ? "Minimal harus ada satu admin aktif. Tambahkan admin lain terlebih dahulu."
              : params.error === "notfound"
                ? "Akun tidak ditemukan."
                : "Permintaan tidak valid."}
        </Alert>
      ) : null}

      {revealed && revealed.length > 0 ? (
        <div className="card overflow-hidden border-primary/30">
          <div className="flex flex-col gap-2 border-b border-line bg-primary-soft/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                <KeyRound size={16} className="text-primary" /> Kode akses baru — tampil sekali
              </p>
              <p className="mt-0.5 text-xs text-muted">
                Salin dan berikan kepada pengguna. Kode asli tidak disimpan dan tidak dapat ditampilkan lagi.
              </p>
            </div>
            <a href="/admin/pengguna" className="btn btn-primary btn-sm">
              <CheckCircle2 size={14} /> Sudah saya simpan
            </a>
          </div>
          <div className="grid gap-2 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {revealed.map((code) => (
              <div key={code.id} className="rounded-xl border border-line bg-surface-2 px-3 py-2.5">
                <code className="select-all font-mono text-base font-bold tracking-[0.16em] text-ink">
                  {code.raw}
                </code>
                <p className="mt-1 truncate text-[0.66rem] text-muted">{code.note ?? ROLE_LABELS[code.role]}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total akun" value={counts.total} hint="Semua peran" icon={Users} />
        <StatCard label="Admin" value={counts.admins} hint="Akses penuh" icon={UserCog} tone="primary" />
        <StatCard label="PJ" value={counts.pj} hint="Per mata kuliah" icon={KeyRound} tone="warning" />
        <StatCard label="Mahasiswa" value={counts.mahasiswa} hint="Akun peserta" icon={Users} tone="success" />
      </section>

      <div id="keamanan-login">
        <SectionCard
          title="Keamanan login"
          description="Akun terkunci setelah 3 kode akses salah. Buka kunci hanya setelah pengguna terverifikasi."
          icon={ShieldCheck}
        >
          {lockedAccounts.length ? (
            <div className="space-y-2">
              {lockedAccounts.map((lock) => (
                <div
                  key={lock.key}
                  className="flex flex-col gap-2 rounded-xl border border-danger/25 bg-danger-soft/40 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                      <LockKeyhole size={14} className="text-danger" />
                      {lock.display_name}
                      {lock.role ? (
                        <Badge tone={ROLE_TONE[lock.role]}>{ROLE_LABELS[lock.role]}</Badge>
                      ) : lock.key.startsWith("name:") ? (
                        <Badge tone="neutral">Nama bersama</Badge>
                      ) : (
                        <Badge tone="neutral">Akun dihapus</Badge>
                      )}
                    </p>
                    <p className="mt-0.5 text-[0.7rem] text-muted">
                      {lock.attempts} percobaan salah · terkunci {formatDateTime(lock.locked_at)}
                    </p>
                  </div>
                  {lock.role || lock.key.startsWith("name:") ? (
                    <form action={unlockLoginAction}>
                      <input type="hidden" name="user_id" value={lock.key} />
                      <button className="btn btn-sm btn-outline">
                        <Unlock size={13} /> Buka kunci
                      </button>
                    </form>
                  ) : (
                    <span className="text-[0.7rem] text-muted">
                      Tidak ada akun aktif untuk dibuka.
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="flex items-center gap-2 text-xs text-muted">
              <CheckCircle2 size={14} className="text-success" />
              Tidak ada akun yang terkunci saat ini.
            </p>
          )}
        </SectionCard>
      </div>

      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <SearchForm
          action="/admin/pengguna"
          defaultValue={query}
          placeholder="Cari nama, NIM, atau email…"
          className="w-full sm:max-w-sm"
        />
        <p className="text-xs text-muted">{accounts.length} akun ditampilkan</p>
      </div>

      <SectionCard
        title="Daftar akun"
        description="Reset kode akses kapan saja. Kode lama langsung tidak berlaku setelah direset."
        icon={UserCog}
      >
        {accounts.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Belum ada akun"
            description="Tambahkan akun pertama untuk mulai membagikan akses masuk."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Pengguna</th>
                  <th>NIM</th>
                  <th>Peran</th>
                  <th>Penugasan</th>
                  <th>Kode akses</th>
                  <th>Status</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => {
                  const courseIds = account.role === "pj" ? (pjCourseIdsMap.get(account.id) ?? []) : [];
                  const courseNames = courses
                    .filter((course) => courseIds.includes(course.id))
                    .map((course) => course.name);
                  return (
                    <tr key={account.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={account.full_name} size={34} />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-ink">{account.full_name}</p>
                            <p className="truncate text-[0.68rem] text-muted">{account.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="text-[0.78rem]">{account.nim ?? account.student_nim ?? "—"}</td>
                      <td>
                        <Badge tone={ROLE_TONE[account.role]}>{ROLE_LABELS[account.role]}</Badge>
                      </td>
                      <td className="max-w-[190px] text-[0.74rem]">
                        {account.role === "pj" ? (
                          courseNames.length ? (
                            <span className="text-ink">{courseNames.join(" · ")}</span>
                          ) : (
                            <span className="text-muted">Belum ada mata kuliah</span>
                          )
                        ) : account.role === "mahasiswa" ? (
                          account.student_id ? (
                            <span className="text-muted">Terhubung data mahasiswa</span>
                          ) : (
                            <span className="text-muted">—</span>
                          )
                        ) : (
                          <span className="text-muted">Seluruh kelas</span>
                        )}
                      </td>
                      <td>
                        <code className="font-mono text-[0.76rem] font-semibold tracking-[0.1em] text-ink">
                          {account.access_code_hint ?? "—"}
                        </code>
                        <p className="mt-0.5 text-[0.62rem] text-muted">
                          {account.access_code_disabled
                            ? "Kode dinonaktifkan"
                            : account.access_code_updated_at
                              ? `Diperbarui ${formatDateTime(account.access_code_updated_at)}`
                              : "Belum diatur"}
                        </p>
                      </td>
                      <td>
                        <div className="flex flex-col gap-1">
                          <Badge tone={account.is_active ? "success" : "danger"}>
                            {account.is_active ? "Aktif" : "Nonaktif"}
                          </Badge>
                          {account.access_code_disabled ? (
                            <Badge tone="warning">Kode mati</Badge>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <ModalForm
                            title={`Ubah akun ${account.full_name}`}
                            action={updateAccountAction}
                            trigger={<Pencil size={13} />}
                            triggerClassName="icon-btn h-8 w-8"
                            wide
                          >
                            <input type="hidden" name="user_id" value={account.id} />
                            <UserAccountFields
                              courses={courseOptions}
                              role={account.role}
                              fullName={account.full_name}
                              nim={account.nim ?? account.student_nim ?? ""}
                              email={account.email.endsWith("@kelas.local") ? "" : account.email}
                              courseIds={courseIds}
                              lockRole
                            />
                          </ModalForm>

                          <ConfirmForm
                            action={resetAccessCodeAction}
                            message={`Reset kode akses "${account.full_name}"? Kode lama langsung tidak berlaku.`}
                            label={<KeyRound size={13} />}
                            className="icon-btn h-8 w-8"
                          >
                            <input type="hidden" name="user_id" value={account.id} />
                          </ConfirmForm>

                          <form action={toggleAccessCodeAction}>
                            <input type="hidden" name="user_id" value={account.id} />
                            <button
                              className="icon-btn h-8 w-8"
                              title={account.access_code_disabled ? "Aktifkan kode akses" : "Nonaktifkan kode akses"}
                            >
                              <ShieldOff size={13} />
                            </button>
                          </form>

                          <form action={toggleAccountActiveAction}>
                            <input type="hidden" name="user_id" value={account.id} />
                            <button
                              className="icon-btn h-8 w-8"
                              title={account.is_active ? "Nonaktifkan akun" : "Aktifkan akun"}
                            >
                              <Power size={13} />
                            </button>
                          </form>

                          <ConfirmForm
                            action={deleteAccountAction}
                            message={`Hapus akun "${account.full_name}"? Riwayat akademik mahasiswa tetap disimpan.`}
                            label={<Trash2 size={13} />}
                            className="icon-btn h-8 w-8 text-danger"
                          >
                            <input type="hidden" name="user_id" value={account.id} />
                          </ConfirmForm>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Cara kerja akses" description="Keamanan akun kelas." icon={KeyRound}>
        <ul className="grid gap-2.5 text-[0.8rem] leading-relaxed text-muted sm:grid-cols-2">
          {[
            "Pengguna masuk dengan nama pengguna plus kode akses.",
            "Kode akses acak 12 karakter, disimpan sebagai hash, dan dapat dipakai berulang.",
            "Admin dapat mereset atau menonaktifkan kode tanpa menghapus akun.",
            "Setelah 3 kode salah, login terkunci sampai admin membuka kuncinya.",
            "Hanya admin yang dapat melihat dan mengubah NIM mahasiswa.",
            "Kode akses admin hanya bisa diganti oleh admin, dengan verifikasi kode lama.",
          ].map((item) => (
            <li key={item} className="flex items-start gap-2">
              <CheckCircle2 size={14} className="mt-0.5 flex-none text-success" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );
}
