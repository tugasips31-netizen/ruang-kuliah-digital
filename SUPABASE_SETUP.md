# Supabase Setup — Ruang Kuliah Digital

Dokumen ini menjelaskan cara menyiapkan **Supabase Auth + Database + RLS + Storage**
sebagai penyimpanan utama. Skema lengkap ada di [`supabase/schema.sql`](supabase/schema.sql).

> **Status saat ini:** aplikasi berjalan dengan SQLite lokal (`node:sqlite`) agar bisa
> diuji tanpa kredensial. SDK `@supabase/supabase-js`, klien browser
> (`src/lib/supabase/client.ts`), dan indikator koneksi di `/login` sudah disiapkan,
> tetapi autentikasi, data, dan penyimpanan berkas **masih memakai SQLite**. Integrasi
> runtime penuh **belum diaktifkan** karena proyek Supabase, URL, anon key, dan
> service-role key belum tersedia. Dokumen ini adalah panduan lengkap untuk
> mengaktifkannya. Tidak ada kredensial yang dikarang di proyek ini.

---

## 1. Buat proyek dan jalankan skema

1. Buat proyek di <https://supabase.com/dashboard>.
2. Buka **SQL Editor**, tempel seluruh isi `supabase/schema.sql`, lalu **Run**.
   Skema membuat:
   - `public.users` (termasuk `nim` unik), `theme_preferences`, `sessions`
   - data akademik: semester, mahasiswa, mata kuliah, `pj_assignments`, keanggotaan,
     pertemuan, absensi, catatan, berkas, tugas, presentasi, pengumuman, materi
   - `notifications`, `activity_logs`
   - `users.access_code_hash/hint/updated_at/disabled` (kode akses ter-hash),
     `code_attempts` (rate limit),
     `push_subscriptions` (Web Push)
   - helper RLS (`is_admin`, `is_course_pj`, `is_enrolled`, `can_manage_course`, ...)
   - trigger mirror `auth.users` → `public.users`
   - bucket privat `course-files`
3. Buka **Storage** dan pastikan bucket `course-files` ada (dibuat oleh skema).

---

## 2. Konfigurasi Authentication

Di **Authentication → Providers → Email**:

- Aktifkan **Email** provider (dipakai untuk identitas internal akun yang dibuat
  server), tetapi **matikan “Allow new users to sign up”**.
- Tidak ada pendaftaran mandiri dan tidak ada reset kata sandi lewat email. Pengguna
  masuk dengan **nama pengguna + kode akses**; kode dikelola admin. **NIM hanya
  untuk admin** dan tidak boleh dikirim ke sesi PJ/mahasiswa.
- Atur **Site URL** ke domain aplikasi (mis. `https://kelas.example.com`) dan tambahkan
  URL aplikasi ke **Redirect URLs** bila nanti memakai magic link sesi.
- SMTP tidak wajib karena aplikasi tidak mengirim email reset kata sandi.

Akun dibuat **hanya dari server** memakai service-role key dan Supabase Admin API
(`auth.admin.createUser`) dengan email terkonfirmasi dan kata sandi acak yang tidak
dipakai untuk login. Peran dan kode akses disimpan di `public.users`; pengguna tidak
pernah memilih peran sendiri.

---

## 3. Variabel lingkungan

Isi `.env.local` (jangan commit):

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>   # server-only, jangan pernah ke browser

# Hash kode akses
ACCESS_CODE_PEPPER=<string-acak-panjang>

# Web Push (lihat bagian 6)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<public-key>
VAPID_PRIVATE_KEY=<private-key>
VAPID_SUBJECT=mailto:admin@kelas.ac.id
```

Aturan penting:

- `NEXT_PUBLIC_*` boleh sampai ke browser; **service-role key tidak boleh**.
- Jangan pernah mengimpor modul service-role ke komponen client. Tempatkan di
  `src/lib/...` yang berisi `import "server-only"`.
- Ganti `ACCESS_CODE_PEPPER` sebelum produksi. Mengganti pepper membuat semua kode
  akses lama tidak valid (admin harus mereset kode).
- Setelah mengisi URL/anon key, **build ulang** (`npm run build`) karena nilai
  `NEXT_PUBLIC_*` disematkan saat build. Halaman `/login` akan menampilkan
  “Supabase terhubung” bila proyek dapat dijangkau.

---

## 4. Alur login dengan kode akses (server-side)

Login mengirim **2 field**: nama pengguna + kode akses. Peran dibaca dari
database, bukan dipilih pengguna.

Urutan yang benar di server (service-role):

1. Normalisasi kode ke format `XXXX-XXXX-XXXX` dan nama (trim, case-insensitive).
2. Cek rate limit `code_attempts` untuk kombinasi nama + hash IP (maks. 10 gagal /
   15 menit). Setelah 3 kode salah pada akun yang sama, kunci akun di `login_locks`
   sampai admin membuka kuncinya.
3. Cari pengguna aktif dengan `full_name` yang cocok, lalu pastikan
   `access_code_disabled = false`.
4. Hitung `sha256(`${ACCESS_CODE_PEPPER}:${kode}`)` dan bandingkan **constant-time**
   dengan `users.access_code_hash`.
5. Jika cocok, buat sesi (`@supabase/ssr`, cookie `httpOnly`) dan arahkan sesuai peran:
   `admin → /admin`, `pj → /pj`, `mahasiswa → /mahasiswa`.
6. Kode bersifat **dapat dipakai berulang**; tidak ada status “terpakai”.

### Membuat, mereset, dan menonaktifkan kode

1. Admin membuat akun dari **Pengguna & Akses**: buat auth user lewat Admin API
   (`email_confirm: true`, kata sandi acak yang tidak dipakai login), lalu isi
   `public.users` (`role`, `nim`, `full_name`, hash + hint kode).
2. Untuk PJ: isi `pj_assignments (course_id, user_id)`. Satu akun PJ boleh memegang
   banyak mata kuliah; satu mata kuliah hanya punya satu PJ. Setiap pergantian PJ
   ditulis ke `pj_assignment_history` (baris lama ditutup dengan `ended_at`), sehingga
   riwayat penugasan tetap ada meski akun atau mata kuliah dihapus.
3. Untuk mahasiswa: buat baris `students` dan `course_students` sesuai mata kuliah.
4. Kode asli **hanya ditampilkan sekali**; database hanya menyimpan hash + hint
   tersamar (`ABCD-••••-JKLM`). Jangan pernah menulis kode asli ke log.
5. **Reset** mengganti `access_code_hash`, `access_code_hint`, dan
   `access_code_updated_at`, lalu menghapus sesi lama milik pengguna. **Nonaktifkan**
   hanya mengubah `access_code_disabled` tanpa menghapus akun.
6. Admin pertama dibuat lewat `/setup` saat database kosong; setelah itu semua akun
   dikelola dari satu halaman tersebut.

Di aplikasi lokal, `/daftar` dan `/lupa-password` dialihkan ke `/login`. Saat upgrade
dari versi lama, akun yang belum punya kode otomatis dibuatkan satu dan daftar kode awal
ditulis ke `data/access-codes-bootstrap.txt` (folder `data/` di-ignore Git).

---

## 5. Row Level Security (ringkasan)

| Tabel | Admin | PJ | Mahasiswa |
| --- | --- | --- | --- |
| `users` | semua | diri sendiri | diri sendiri |
| `users.access_code_*` (kolom) | baca hint, tulis lewat server | hint sendiri | hint sendiri |
| `courses` | semua | yang ditugaskan | yang diikuti |
| `pj_assignments` | semua | milik sendiri | — |
| `meetings`, `tasks`, `presentations`, `materials` | semua | kelola mata kuliahnya | baca mata kuliahnya |
| `attendance` | semua | kelola mata kuliahnya | baca milik sendiri |
| `announcements` | semua | kelola mata kuliahnya | baca yang relevan |
| `notifications`, `push_subscriptions`, `theme_preferences` | milik sendiri | milik sendiri | milik sendiri |
| `code_attempts` | tidak ada akses (service-role saja) | — | — |

RLS diuji dari dua akun berbeda: mahasiswa tidak boleh membaca data mata kuliah lain,
PJ tidak boleh mengubah mata kuliah yang bukan tugasnya, dan bukan admin tidak boleh
membaca kolom kode akses milik pengguna lain. Hash kode hanya ditulis server
(service-role); klien tidak pernah menerima kode asli selain sekali saat dibuat/direset.

---

## 6. Web Push

Web Push mengirim notifikasi nyata ke perangkat (bukan hanya lonceng dalam aplikasi).

1. Buat pasangan kunci VAPID:
   ```bash
   node scripts/generate-vapid.mjs
   ```
2. Salin hasilnya ke `.env.local` (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `VAPID_SUBJECT`).
3. Pengguna membuka **Pengaturan → Notifikasi push → Aktifkan**, memberi izin, dan
   subscription disimpan di `push_subscriptions`.
4. Aplikasi mengirim push melalui `web-push` saat:
   - tugas baru dibuat,
   - tenggat tugas diubah,
   - jadwal mata kuliah / pertemuan diubah,
   - pengumuman **penting** dibuat,
   - pengingat tenggat H-3, H-2, H-1, dan hari-H (dibuat saat area mahasiswa dibuka).

### Agar push sampai ke ponsel

- Sajikan aplikasi lewat **HTTPS** (localhost dikecualikan). Web Push tidak berjalan di
  `http://192.168.x.x`.
- **Android/Chrome:** pasang PWA dari menu Chrome → “Instal aplikasi”.
- **iPhone/iPad:** Safari → Bagikan → “Tambah ke Layar Utama” (iOS 16.4+). Push iOS
  hanya berjalan untuk PWA yang dipasang.
- Pastikan izin notifikasi situs tidak diblokir.
- Untuk pengingat yang berjalan **tanpa** pengguna membuka aplikasi, jadwalkan
  pemanggilan `sendPushToUsers` dari cron/Edge Function (mis. Supabase Cron atau
  scheduler eksternal). Saat ini pengingat tenggat dibuat saat dashboard mahasiswa
  dibuka, sehingga tidak butuh server tambahan.

Subscription kedaluwarsa (HTTP 404/410) otomatis dihapus dari database.

---

## 7. Mengaktifkan runtime Supabase

Skema dan RLS sudah siap, tetapi lapisan data aplikasi masih SQLite. Untuk pindah:

1. `@supabase/supabase-js` dan klien browser `src/lib/supabase/client.ts` sudah ada.
   Tambahkan `@supabase/ssr` saat sesi cookie di server mulai dipakai.
2. Buat `src/lib/supabase/server.ts` (cookie-based, `server-only`). Saat ini baru ada
   `src/lib/supabase/status.ts` untuk health check halaman login.
3. Ganti query di `src/lib/data.ts` dan operasi tulis di `src/lib/actions/*` agar memakai
   Supabase client. Pertahankan guard peran yang sudah ada.
4. Ganti sesi lokal (`src/lib/auth.ts`) dengan `supabase.auth.getUser()` +
   `exchangeCodeForSession`; hapus tabel `sessions` bila tidak dipakai.
5. Ganti penyimpanan berkas `storage/uploads` dengan Supabase Storage (bucket
   `course-files`) dan gunakan `files.storage_path`.
6. Pindahkan verifikasi kode akses + rate limit ke server (hash `users.access_code_hash`
   dengan `ACCESS_CODE_PEPPER` dan tabel `code_attempts`).
7. Uji ulang checklist akhir: landing satu tombol, login 2 field (nama/NIM + kode),
   kode dapat dipakai berulang, reset/nonaktif kode, NIM unik, PJ multi-mata-kuliah,
   routing peran, RLS, dan push.

Sampai langkah ini selesai, **jangan klaim Supabase live sudah berjalan**.
