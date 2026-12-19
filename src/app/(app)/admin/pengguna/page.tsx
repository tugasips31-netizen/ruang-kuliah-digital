import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  MessageCircle,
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
  listRecoveryRequests,
  listUserAccounts,
} from "@/lib/data";
import {
  createAccountAction,
  deleteAccountAction,
  resetAccessCodeAction,
  setAccessCodeAction,
  toggleAccessCodeAction,
  toggleAccountActiveAction,
  unlockLoginAction,
  updateAccountAction,
} from "@/lib/actions/users";
import { rejectRecoveryRequestAction, resolveRecoveryRequestAction } from "@/lib/actions/recovery";
import { listLoginLocks, takeAccessCodeReveal } from "@/lib/codes";
import { CopyWaButton } from "@/components/admin/copy-wa-button";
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
import { ROLE_LABELS, formatDateTime, normalizeWaNumber, whatsappHref, type Role } from "@/lib/utils";
import { RevealedCodeCard } from "@/components/admin/revealed-code-card";

export const metadata: Metadata = { title: "Pengguna & Akses" };

const ROLE_TONE: Record<Role, "primary" | "warning" | "success"> = {
  admin: "primary",
  pj: "warning",
  mahasiswa: "success",
};

type Search = Promise<{ q?: string; ok?: string; error?: string; reveal?: string; new?: string }>;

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
  const lockedAccounts = await listLoginLocks();
  const recoveryRequests = await listRecoveryRequests();
  const pjCourseIdsMap = new Map<string, string[]>();
  for (const a of accounts) { if (a.role === 'pj') pjCourseIdsMap.set(a.id, await getPjCourseIds(a.id)); }
  const reveal = typeof params.reveal === "string" ? takeAccessCodeReveal(params.reveal, admin.id) : null;
  const revealedCode = reveal?.raw ?? null;

  return (
    <div className="space-y-5">
      <PageHeader scene="admin"
        eyebrow="Administrasi"
        title="Pengguna & Akses"
        description="Admin menentukan kode akses sendiri (manual). Kode bisa diubah kapan saja dari tombol Edit Kode."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/profil" className="btn btn-outline">
              <LockKeyhole size={15} /> Kode akses saya
            </Link>
            <ModalForm
              title="Tambah akun pengguna"
              description="Isi data akun. Ketik kode akses sendiri, atau kosongkan untuk dibuat otomatis."
              action={createAccountAction}
              trigger={<><Plus size={15} /> Tambah pengguna</>}
              submitLabel="Simpan akun"
              wide
            >
              <UserAccountFields courses={courseOptions} showAccessCode />
            </ModalForm>
          </div>
        }
      />

      {params.ok === "unlock" ? (
        <Alert tone="success">
          <Unlock size={15} className="mr-1 inline" /> Kunci login berhasil dibuka. Pengguna dapat mencoba masuk lagi.
        </Alert>
      ) : null}
      {params.ok && params.ok !== "unlock" && !revealedCode ? (
        <Alert tone="success">
          <CheckCircle2 size={15} className="mr-1 inline" /> Perubahan akun berhasil disimpan.
        </Alert>
      ) : null}
      {revealedCode ? (
        <RevealedCodeCard
          code={revealedCode}
          name={reveal?.name}
          phone={reveal?.phone}
          email={reveal?.email}
        />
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
                : params.error === "db"
                  ? "Operasi database gagal. Perubahan dibatalkan dan kode lama tetap berlaku."
                  : "Permintaan tidak valid."}
        </Alert>
      ) : null}

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total akun" value={counts.total} hint="Semua peran" icon={Users} />
        <StatCard label="Admin" value={counts.admins} hint="Akses penuh" icon={UserCog} tone="primary" />
        <StatCard label="PJ" value={counts.pj} hint="Per mata kuliah" icon={KeyRound} tone="warning" />
        <StatCard label="Mahasiswa" value={counts.mahasiswa} hint="Akun peserta" icon={Users} tone="success" />
      </section>

      <div id="permintaan-pemulihan">
        <SectionCard
          title="Permintaan lupa kode akses"
          description="Verifikasi identitas lalu klik Proses + buat kode. Kode baru muncul sekali untuk disalin atau dibagikan via WA/email. Anda juga bisa memakai Edit Kode pada akun terkait."
          icon={KeyRound}
        >
          {recoveryRequests.length ? (
            <div className="space-y-2">
              {recoveryRequests.map((r) => {
                const waMsg = "Halo " + r.full_name + ", admin sedang memproses permintaan kode akses Anda. Silakan tunggu kode baru dari admin.";
                const waHref = whatsappHref(r.user_phone || r.contact, waMsg);
                return (
                  <div key={r.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface-2/40 px-3.5 py-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                        {r.full_name}
                        <Badge tone={r.status === "pending" ? "warning" : r.status === "resolved" ? "success" : "neutral"}>{r.status === "pending" ? "Menunggu" : r.status === "resolved" ? "Selesai" : "Ditolak"}</Badge>
                        {r.matched ? <Badge tone="primary">Data cocok</Badge> : <Badge tone="danger">Perlu verifikasi</Badge>}
                      </p>
                      <p className="mt-0.5 text-[0.7rem] text-muted">Kontak: {r.contact || "—"} {r.user_email ? " · email akun: " + r.user_email : ""} {r.user_phone ? " · WA akun: " + r.user_phone : ""}</p>
                      <p className="mt-0.5 text-[0.68rem] text-muted">{formatDateTime(r.created_at)} {r.note ? " · " + r.note : ""}</p>
                    </div>
                    {r.status === "pending" ? (
                      <div className="flex flex-wrap gap-1.5">
                        {r.user_id ? (
                          <form action={resolveRecoveryRequestAction}>
                            <input type="hidden" name="request_id" value={r.id} />
                            <button className="btn btn-primary btn-sm">Proses + buat kode</button>
                          </form>
                        ) : null}
                        <form action={rejectRecoveryRequestAction}>
                          <input type="hidden" name="request_id" value={r.id} />
                          <button className="btn btn-outline btn-sm">Tolak</button>
                        </form>
                        {normalizeWaNumber(r.user_phone || r.contact) ? (
                          <a className="btn btn-soft btn-sm" href={waHref} target="_blank" rel="noreferrer">WhatsApp</a>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="flex items-center gap-2 text-xs text-muted"><CheckCircle2 size={14} className="text-success" />Belum ada permintaan pemulihan kode akses.</p>
          )}
        </SectionCard>
      </div>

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
        description="Klik Edit Kode untuk mengetik kode akses baru secara manual. Kode lama langsung tidak berlaku."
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
                  const isSelf = account.id === admin.id;
                  return (
                    <tr key={account.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={account.full_name} size={34} />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-ink">{account.full_name} {isSelf ? <span className="text-[0.65rem] text-muted">(Anda)</span> : null}</p>
                            <p className="truncate text-[0.68rem] text-muted">{account.email}</p>
                            {(account.phone || account.student_phone) ? <p className="truncate text-[0.64rem] text-muted/80">WA: {account.phone || account.student_phone}</p> : null}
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
                        <p className="text-[0.76rem] font-medium text-ink">
                          {account.access_code_updated_at ? "Sudah disetel" : "Belum disetel"}
                        </p>
                        <p className="mt-0.5 text-[0.62rem] text-muted">
                          {account.access_code_disabled
                            ? "Kode dinonaktifkan"
                            : account.access_code_updated_at
                              ? `Diperbarui ${formatDateTime(account.access_code_updated_at)}`
                              : "Klik Edit Kode untuk atur"}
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
                          <CopyWaButton name={account.full_name} phone={account.phone ?? account.student_phone ?? null} />
                          <ModalForm
                            title={`Ubah akun ${account.full_name}`}
                            action={updateAccountAction}
                            trigger={<Pencil size={13} />}
                            triggerClassName="btn btn-outline btn-sm px-2.5"
                            wide
                          >
                            <input type="hidden" name="user_id" value={account.id} />
                            <UserAccountFields
                              courses={courseOptions}
                              role={account.role}
                              fullName={account.full_name}
                              nim={account.nim ?? account.student_nim ?? ""}
                              email={account.email.endsWith("@kelas.local") ? "" : account.email}
                              phone={account.phone ?? account.student_phone ?? ""}
                              courseIds={courseIds}
                              lockRole
                            />
                          </ModalForm>

                          <ModalForm
                            title={`Edit kode akses ${account.full_name}`}
                            description="Ketik kode akses baru secara manual. Kode lama langsung tidak berlaku. Setelah disimpan, kode baru bisa Anda salin/bagikan."
                            action={setAccessCodeAction}
                            trigger={<><KeyRound size={13} /> Edit Kode</>}
                            triggerClassName="btn btn-outline btn-sm px-2.5"
                            submitLabel="Simpan kode akses"
                          >
                            <input type="hidden" name="user_id" value={account.id} />
                            <div>
                              <label className="label">Kode akses baru</label>
                              <input name="new_access_code" className="field font-mono tracking-wide" required minLength={6} maxLength={32} placeholder="Contoh: AFIFAH2026" autoComplete="off" />
                              <p className="mt-1.5 text-[0.68rem] text-muted">6-32 karakter huruf/angka. Anda yang menentukan isinya. Kode lama langsung nonaktif.</p>
                            </div>
                          </ModalForm>

                          <ConfirmForm
                            action={resetAccessCodeAction}
                            message={`Buat kode akses acak baru untuk \"${account.full_name}\"? Kode lama langsung tidak berlaku.`}
                            label={<span className="text-[10px] font-bold">Acak</span>}
                            className="btn btn-outline btn-sm px-2"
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
                            message={`Hapus akun \"${account.full_name}\"? Riwayat akademik mahasiswa tetap disimpan.`}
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

      <SectionCard title="Cara kerja akses" description="Ringkas dan jelas." icon={KeyRound}>
        <ul className="grid gap-2.5 text-[0.8rem] leading-relaxed text-muted sm:grid-cols-2">
          {[
            "Admin dapat menentukan kode akses manual per pengguna (Edit Kode).",
            "Kode akses disimpan sebagai hash (bukan teks asli) demi keamanan.",
            "Saat kode diubah, kode lama langsung tidak berlaku.",
            "Setelah 3 kode salah, login terkunci sampai admin membuka kuncinya.",
            "Pengguna masuk dengan nama pengguna + kode akses.",
            "Untuk lupa kode: verifikasi identitas pengguna, lalu atur kode baru manual.",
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

