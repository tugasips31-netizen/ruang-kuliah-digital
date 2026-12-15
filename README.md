# Ruang Kuliah Digital

Aplikasi web satu kelas untuk mengelola perkuliahan: mata kuliah, absensi, catatan
pertemuan, tugas, presentasi, pengumuman, laporan Excel & PDF, notifikasi push, serta
tema tampilan yang tersimpan per akun.

Aplikasi berjalan penuh secara lokal dengan **Next.js 16 + React 19 + SQLite
(`node:sqlite`)**. Tidak ada kredensial atau layanan eksternal yang dibutuhkan untuk
mencoba semua fitur. Skema **Supabase + Row Level Security** dan panduan integrasinya
tersedia di `supabase/schema.sql` serta [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md).

Halaman publik `/` hanya menampilkan tombol **Log In** ke `/login`. Semua peran masuk
lewat satu pintu dengan **nama pengguna + kode akses** yang dibuat dan
dikelola admin. Tidak ada pendaftaran mandiri; peran dibaca dari akun di server.
**NIM hanya dapat dilihat dan diubah oleh admin.**

---

## 1. Menjalankan aplikasi

### Prasyarat

- **Node.js 24+** (disarankan 24/26 karena memakai modul bawaan `node:sqlite`)
- npm

### Langkah

```bash
cd ruang-kuliah-digital
npm install
npm run dev
```

Buka <http://localhost:3000>.

Halaman pertama adalah **landing page** dengan satu tombol **Log In**.

- **Login** (`/login`) memakai nama pengguna + kode akses, lalu diarahkan
  otomatis ke dashboard peran. Kode akses dibuat admin, dapat dipakai berulang, dan
  dapat direset/dinonaktifkan.
- `/daftar` dan `/lupa-password` dialihkan ke `/login`; pendaftaran mandiri sudah
  dihapus.

Jika database masih kosong, buat akun admin pertama di **`/setup`**. Kode akses admin
ditampilkan **sekali** setelah akun dibuat. Setelah itu semua akun dikelola dari
**Admin → Pengguna & Akses**.

### Build produksi

```bash
npm run build
npm start
```

### Lokasi data

| Data | Lokasi default | Variabel lingkungan |
| --- | --- | --- |
| Database SQLite | `data/ruang-kuliah.db` | `DATABASE_PATH` |
| Berkas unggahan | `storage/uploads/` | `STORAGE_PATH` |

Keduanya dibuat otomatis. Hapus database hanya jika ingin memulai dari nol (akun admin
juga akan hilang dan `/setup` aktif kembali).

Contoh `.env.local` (opsional):

```env
DATABASE_PATH=C:\data\ruang-kuliah\ruang-kuliah.db
STORAGE_PATH=C:\data\ruang-kuliah\uploads

# Pepper kode akses (wajib sebelum produksi)
ACCESS_CODE_PEPPER=ganti-dengan-string-acak-panjang

# Web Push — buat dengan: node scripts/generate-vapid.mjs
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:admin@kelas.ac.id
```

> Saat aplikasi lama pertama kali dijalankan dengan versi ini, setiap akun yang belum
> punya kode akses otomatis dibuatkan satu. Daftar kode awal ditulis ke
> `data/access-codes-bootstrap.txt` (folder `data/` di-ignore Git). Bagikan kodenya,
> lalu hapus berkas itu. Kode asli tidak pernah disimpan di database.

Tanpa kunci VAPID, aplikasi tetap berjalan dan notifikasi dalam aplikasi tetap muncul;
hanya pengiriman push ke perangkat yang nonaktif.

---

## 2. Peran dan hak akses

Login hanya memakai **nama pengguna + kode akses**; aplikasi membaca peran
dari database dan mengarahkan ke dashboard yang sesuai. Tidak ada pemilih peran dan
tidak ada pendaftaran mandiri. **NIM adalah data admin-only**: PJ dan mahasiswa tidak
menerima NIM dari server, bukan sekadar kolom yang disembunyikan.

| Peran | Dasbor | Hak akses |
| --- | --- | --- |
| **Admin / Sekretaris Kelas** | `/admin` | Seluruh data: mata kuliah, akun & kode akses, mahasiswa, jadwal, absensi, presentasi, tugas, pengumuman, catatan pertemuan, semester, laporan, aktivitas PJ |
| **PJ Mata Kuliah** | `/pj` | Hanya mata kuliah yang ditugaskan: absensi, pemateri/moderator, kuis, catatan pertemuan, tugas, laporan mata kuliahnya |
| **Mahasiswa** | `/mahasiswa` | Hanya-baca untuk mata kuliah yang diikuti: jadwal, tugas/tenggat, presentasi, pengumuman, catatan pertemuan, riwayat absensi sendiri + unduh laporan pribadi, notifikasi |

Pembatasan dilakukan **di server** pada setiap action/API (sesi, peran, dan keanggotaan
mata kuliah), bukan hanya menyembunyikan tombol. `proxy.ts` hanya membantu pengalihan
halaman dan tidak dijadikan satu-satunya pengaman.

### Akun & kode akses

1. Admin membuka **Pengguna & Akses** (`/admin/pengguna`).
2. Tombol **Tambah pengguna** membuat akun mahasiswa/PJ/admin: nama pengguna, NIM
   (khusus admin), peran, dan mata kuliah (untuk PJ/mahasiswa). Kode akses dibuat otomatis.
3. Kode tampil **sekali** setelah akun dibuat. Database hanya menyimpan hash SHA-256
   dengan pepper dan hint tersamar (`ABCD-••••-JKLM`).
4. Kode dapat dipakai **berulang**. Admin dapat **reset** (kode lama langsung mati) atau
   **menonaktifkan** kode tanpa menghapus akun.
5. Satu akun PJ dapat memegang **beberapa mata kuliah**; satu mata kuliah hanya punya
   satu PJ. Peran tidak bisa diubah sendiri oleh PJ/mahasiswa.
6. Mengganti PJ **tidak menghapus riwayat**: tabel `pj_assignment_history` menyimpan
   penugasan lama (nama PJ dan mata kuliah di-snapshot), dan admin dapat melihatnya di
   kartu mata kuliah → **Riwayat PJ**.
7. Percobaan masuk dibatasi **10 kali / 15 menit** per kombinasi nama + IP.

### Alur singkat admin

1. **Semester** → pastikan ada semester aktif (dibuat otomatis saat pertama jalan).
2. **Mata Kuliah** → tambah mata kuliah, dosen, jadwal, jumlah pertemuan.
3. **Pengguna & Akses** → buat akun admin/PJ/mahasiswa, atur penugasan, salin kode akses.
4. **Ruang mata kuliah** (`/kelas/[id]`) → pertemuan, absensi, catatan, tugas,
   presentasi, pengumuman, laporan.

PJ membuka ruang kelas yang sama, tetapi hanya untuk mata kuliah yang ditugaskan.
Mahasiswa melihat ruang kelas dalam mode baca.

### Tema

Tujuh tema tersimpan per akun: **Lavender Soft, Sage Green, Dusty Pink, Baby Blue,
Cream Beige, Light Mode, Dark Mode**. Ganti dari ikon palet di header atau di
**Pengaturan → Tema tampilan**. Tema juga disimpan sebagai cookie agar tidak berkedip
saat halaman dimuat.

### Ekspor, notifikasi, PWA, Web Push

- **Excel (`.xlsx`)** dan **PDF** tersedia lewat **dropdown laporan** di halaman Laporan
  admin/PJ serta halaman Absensi mahasiswa: pilih laporan → **Lihat**, **PDF**, atau
  **Excel**. Ekspor mengikuti peran: admin semua mata kuliah, PJ hanya mata kuliahnya,
  mahasiswa hanya data kehadiran miliknya.
- **Lonceng notifikasi** menampilkan jumlah belum dibaca dan riwayat di `/notifikasi`.
- **Web Push nyata**: aktifkan per perangkat di **Pengaturan → Notifikasi push**. Pesan
  dikirim untuk tugas baru, perubahan tenggat, perubahan jadwal, pengumuman penting, dan
  pengingat tenggat (H-3, H-2, H-1, hari-H). Subscription disimpan di
  `push_subscriptions`; endpoint kedaluwarsa dihapus otomatis.
- Aplikasi dapat dipasang sebagai **PWA** (manifest + service worker + ikon). Push ke
  ponsel memerlukan **HTTPS** (atau localhost) dan PWA terpasang di iOS 16.4+.
- Panduan kunci VAPID dan konfigurasi ponsel ada di
  [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md#6-web-push).

---

## 3. Struktur proyek

```text
src/
  app/
    page.tsx               # landing publik (satu tombol Log In)
    (app)/                 # area setelah login (shell + sidebar)
      admin/
        pengguna/          # akun + kode akses + penugasan PJ
      pj/                  # dashboard & halaman PJ
      mahasiswa/           # dashboard & halaman mahasiswa
      kelas/[courseId]/    # ruang kelas bersama untuk semua peran
      profil/              # profil, info kode akses, tema, notifikasi push
      notifikasi/          # riwayat notifikasi
    api/
      files/[id]/          # penyajian berkas dengan autentikasi
      export/              # ekspor absensi, rekap, mahasiswa, tugas, absensi saya
      push/                # subscribe / unsubscribe Web Push
    login/                 # nama pengguna + kode akses
    setup/                 # bootstrap admin pertama (database kosong)
  components/              # UI, shell, form, kartu domain, laporan, maskot chibi
  lib/
    actions/               # server actions + otorisasi per aksi
    access-codes.ts        # generate/hash/verifikasi kode akses
    auth.ts                # sesi, hash scrypt (legacy), cookie, guard peran
    codes.ts               # rate limit + reveal kode sekali tampil
    data.ts                # seluruh query baca (server-only)
    db.ts                  # skema SQLite + migrasi
    export.ts              # ExcelJS & pdf-lib
    notify.ts              # notifikasi + log aktivitas + dispatch push
    push.ts                # Web Push (VAPID, subscription, kirim)
supabase/schema.sql        # skema Supabase + RLS (target produksi)
scripts/                   # generate kunci VAPID
SUPABASE_SETUP.md          # panduan Auth/DB/RLS/Storage/Web Push
public/                    # ikon, manifest, service worker (push handler)
```

---

## 4. Keamanan yang sudah diterapkan

- Kata sandi lama (legacy) di-hash dengan **scrypt** dan tidak lagi dipakai untuk login.
- **Kode akses** dibuat acak secara kriptografis (12 karakter, alfabet tanpa karakter
  ambigu), disimpan sebagai **hash SHA-256 + pepper**, dan diverifikasi timing-safe.
  Kode asli hanya tampil sekali dan tidak pernah masuk database.
- Sesi berupa token acak; yang disimpan di database hanya **hash SHA-256** dari token.
- Cookie sesi `httpOnly`, `sameSite=lax`, dan `secure` saat HTTPS.
- Setiap server action memanggil guard peran dan memeriksa kepemilikan mata kuliah.
- Admin dapat mereset/menonaktifkan kode akses kapan saja; reset menghapus sesi lama.
- NIM dan kode akses unik dijaga di level database + action. NIM hanya dikirim ke
  sesi/admin dan tidak pernah masuk payload PJ atau mahasiswa.
- Percobaan login dibatasi **10 kali / 15 menit** per nama + IP. Setelah **3 kode
  akses salah** pada akun yang sama, login terkunci sampai admin membuka kunci dari
  **Pengguna & Akses → Keamanan login**.
- Berkas diunduh lewat `/api/files/[id]` yang memeriksa sesi dan akses mata kuliah.
- Ekspor memeriksa peran/kepemilikan sebelum menyusun data.
- Perubahan data penting dicatat di `activity_logs`.

---

## 5. Migrasi ke Supabase (opsional, untuk produksi)

Aplikasi ini **saat ini menyimpan data secara lokal di SQLite**. Skema Supabase + RLS
sudah disiapkan di `supabase/schema.sql`, termasuk tabel `code_attempts`,
`push_subscriptions`, `nim` (admin-only di lapisan aplikasi), helper RLS, dan fungsi
service-role untuk
mengklaim kode secara atomik. **Tidak ada kredensial Supabase yang dibuat atau
ditempelkan ke proyek ini**, jadi integrasi live belum aktif sampai Anda menyediakan
proyek dan mengganti lapisan data.

Fondasi klien sudah terpasang: `@supabase/supabase-js`, konfigurasi publik di
`src/lib/supabase/config.ts`, klien browser di `src/lib/supabase/client.ts`, dan
indikator status koneksi di halaman `/login`. Isi `NEXT_PUBLIC_SUPABASE_URL` dan
`NEXT_PUBLIC_SUPABASE_ANON_KEY` di `.env` (sudah dibuat, di-ignore Git) untuk
mengaktifkannya. Login tetap memakai nama + kode akses dari SQLite sampai migrasi
autentikasi dilakukan.

Panduan lengkap langkah demi langkah ada di
[`SUPABASE_SETUP.md`](SUPABASE_SETUP.md): menjalankan skema, mengatur Auth (termasuk
mematikan public sign-up), variabel lingkungan, alur pendaftaran kode di server, seed 30
kode, ringkasan RLS, Web Push, dan checklist untuk mengganti adapter runtime.

> **Catatan jujur:** migrasi runtime Supabase (adapter, auth Supabase, storage) belum
> dikerjakan karena kredensial belum tersedia. Fondasi skema + RLS + panduan sudah
> lengkap, dan aplikasi lokal berfungsi penuh untuk seluruh alur peran.

---

## 6. Pemeriksaan kualitas

```bash
npx tsc --noEmit     # TypeScript
npm run lint         # ESLint
npm run build        # build produksi
```

---

## 7. Publikasi aman ke GitHub (repo privat)

> Repo Git belum dibuat di mesin ini karena `git` belum terpasang. Pasang **Git for
> Windows** dari <https://git-scm.com/download/win>, lalu jalankan perintah di bawah dari
> folder proyek.

### Sebelum push: pastikan tidak ada rahasia

- `.gitignore` sudah mengecualikan `.env*` (kecuali `.env.example`), `data/`,
  `storage/`, `.next/`, `node_modules/`, dan `*.tsbuildinfo`.
- **Jangan** commit `.env.local`, `data/ruang-kuliah.db`,
  `data/access-codes-bootstrap.txt`, isi `storage/uploads/`, atau kunci VAPID/privat.
- Periksa sekali lagi:

```bash
git status --short
git ls-files | findstr /i ".env data storage"   # PowerShell/CMD; harus kosong
```

### Buat repo privat & push pertama

```bash
git init
git add .
git commit -m "chore: initial Ruang Kuliah Digital (auth kode akses, laporan ringkas)"
git branch -M main
git remote add origin https://github.com/USERNAME/ruang-kuliah-digital.git
git push -u origin main
```

Buat repo **Private** lebih dulu di GitHub (jangan centang “Add a README”), lalu ganti
`USERNAME` dengan akun Anda. Jika diminta login, gunakan **Personal Access Token** atau
**GitHub Desktop**; jangan pernah mengetik password GitHub ke dalam aplikasi ini.

### Undang dosen sebagai collaborator

1. Buka repo → **Settings** → **Collaborators** (atau **Manage access**).
2. **Add people** → masukkan username/email GitHub dosen → pilih peran **Read** atau
   **Write** → kirim undangan.
3. Dosen menerima email/notifikasi GitHub dan menyetujui undangan.
4. Jika memakai organisasi, pastikan izin repo di tingkat organisasi mengizinkan
   collaborator.

### Saran struktur commit

Pisahkan commit agar mudah ditinjau dosen:

```text
chore: siapkan konfigurasi proyek & .gitignore aman
feat(auth): login nama pengguna + kode akses yang dikelola admin
feat(admin): halaman Pengguna & Akses (akun, peran, penugasan, reset kode)
feat(reports): dropdown laporan + PDF/Excel per peran
feat(ui): perhalus animasi maskot & animasi dashboard ringan
docs: perbarui README alur akses & panduan GitHub privat
```

---

## 8. Pemecahan masalah

- **`/setup` tidak muncul** — database sudah memiliki akun; login atau hapus
  `data/ruang-kuliah.db` untuk memulai ulang.
- **Kode akses ditolak** — periksa nama pengguna/NIM, salah ketik, kode sudah direset
  atau dinonaktifkan, `ACCESS_CODE_PEPPER` berubah, atau percobaan terlalu sering
  (tunggu 15 menit). Admin dapat mereset dari **Pengguna & Akses**.
- **Kode awal tidak diketahui** — lihat `data/access-codes-bootstrap.txt` jika dibuat
  saat upgrade, atau minta admin lain mereset kode dari **Pengguna & Akses**.
- **Notifikasi push tidak masuk** — pastikan kunci VAPID terisi dan server di-restart,
  situs dibuka lewat HTTPS/localhost, izin notifikasi diberikan, dan di iOS aplikasi
  sudah dipasang ke Layar Utama. Notifikasi dalam aplikasi tetap berjalan tanpanya.
- **Berkas gagal diunggah** — batas unggahan 12 MB per aksi (lihat
  `next.config.ts`); pastikan folder `storage/uploads` dapat ditulis.
- **Data hilang setelah restart** — periksa `DATABASE_PATH`; jalankan dari direktori
  proyek yang sama atau gunakan path absolut.
- **Ekspor PDF kosong** — pastikan data pada semester/mata kuliah yang dipilih memang
  ada; ekspor mengikuti filter yang aktif.
