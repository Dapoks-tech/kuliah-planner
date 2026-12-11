# Kuliah Planner — Catatan Proyek (Handoff)

Dokumen ini untuk melanjutkan proyek di sesi/chat berikutnya.

## Ringkasan
Website untuk menampung PR, tugas, dan kegiatan kemahasiswaan selama kuliah.
Fitur: login/registrasi, lupa sandi, daftar tugas (deadline & status), mata kuliah, kegiatan kemahasiswaan.

## Tautan
- Live: https://kuliah-planner-taupe.vercel.app
- Repo: https://github.com/Dapoks-tech/kuliah-planner
- Lokal: `D:\kuliah planner`
- Supabase project: https://xtvzyscqmhnxunqquiyu.supabase.co

## Tech stack
- Next.js 16.5 (App Router, Turbopack) + React 19 + TypeScript
- Tailwind CSS v4
- Supabase (Auth + Postgres, client-side `@supabase/supabase-js`)
- Hosting: Vercel (auto-deploy dari branch `master`)

Catatan penting: Next 16 punya breaking changes. Baca `node_modules/next/dist/docs/` bila ragu. Tidak memakai middleware/proxy.

## Struktur file kunci
```
src/app/page.tsx              Landing page
src/app/login/page.tsx        Login / daftar / lupa sandi
src/app/reset-password/page.tsx  Set sandi baru (dari tautan email)
src/app/dashboard/page.tsx    Tugas + mata kuliah (nav)
src/app/activities/page.tsx   Kegiatan kemahasiswaan (nav)
src/app/schedule/page.tsx     Jadwal kuliah mingguan (Senin–Minggu)
src/lib/supabase.ts           Supabase client + isSupabaseConfigured
src/lib/types.ts              Tipe & label (Task, Course, Activity)
src/lib/ics.ts                Ekspor .ics (tugas & kegiatan) tanpa dependency
supabase/schema.sql           Skema DB + RLS + GRANT (jalankan di SQL Editor)
```

## Environment variables
Disimpan di `.env.local` (TIDAK di-commit; sudah di `.gitignore`):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key, aman di browser)

Nilai yang sama juga diisi di Vercel → Settings → Environment Variables.

## Database (Supabase)
Tabel: `courses`, `tasks`, `activities`, `schedules`. Semua pakai RLS (`auth.uid() = user_id`).
Pastikan GRANT untuk role `authenticated` sudah dijalankan (lihat bagian Troubleshooting).

Relasi: `tasks.course_id -> courses.id` ON DELETE SET NULL (hapus mata kuliah membuat tugas jadi "Umum").
`schedules.course_id -> courses.id` ON DELETE CASCADE (hapus mata kuliah ikut menghapus jadwalnya).

Setelah menambah fitur jadwal, jalankan ulang `supabase/schema.sql` (aman diulang; memakai `create table if not exists`) atau blok `create table public.schedules ...` + policy + grant di SQL Editor, lalu `notify pgrst, 'reload schema';`.

## Menjalankan lokal
```powershell
cd "D:\kuliah planner"
npm run dev
```
Buka http://localhost:3000

Cek kualitas: `npm run lint` lalu `npm run build`.

## Deploy
1. Commit perubahan: `git add -A`, `git commit -m "..."`, `git push`
2. Vercel auto-deploy dari `master`.
3. Setelah deploy, uji di URL live.

## Fitur selesai
- Auth: daftar, masuk, keluar, lupa sandi (reset via email)
- Tugas: tambah, ubah status, hapus, filter status, badge deadline (H-x/Terlambat)
- Mata kuliah: tambah & hapus (tugas terkait jadi "Umum")
- Kegiatan kemahasiswaan: tambah, ubah status, hapus, filter status & kategori
- Edit tugas & kegiatan (form dipakai ulang: tombol ✎ mengisi form untuk ubah)
- Catatan & link pada tugas (link tampil sebagai "Buka link"); kegiatan sudah punya catatan & lokasi/link
- ICS: ekspor tugas dari `/dashboard` ke `tugas-kuliah.ics` dan kegiatan dari `/activities` ke `kegiatan-kuliah.ics`; format iCalendar tanpa dependency, kompatibel dengan Google Calendar/HP, alarm H-1 otomatis (`VALARM -P1D`). `src/lib/ics.ts` menangani escape teks, line folding, relasi mata kuliah, lokasi, catatan, dan hanya mengekspor item yang belum selesai.
- Jadwal kuliah mingguan di `/schedule`: tambah/edit/hapus sesi (matkul, hari, jam mulai–selesai, ruangan, label sesi), grid Senin–Minggu. 1 matkul bisa banyak sesi. Form tambah mendukung banyak baris sekaligus (`+ Tambah baris`, hapus per baris) dan menyimpan semua dalam satu `insert`; edit tetap satu baris. Otomatis berulang tiap minggu sesuai `day_of_week` (bukan event tanggal sekali jalan).
- Pengingat in-app: banner "Deadline/kegiatan hari ini" & "besok" serta "Terlambat" di `/dashboard` dan `/activities`, hanya untuk item yang belum selesai.
- Ringkasan dashboard: kartu statistik + daftar "Deadline mendatang"/"Kegiatan mendatang" (5 terdekat) di atas daftar.
- Pencarian client-side di `/dashboard` dan `/activities` (judul, catatan, mata kuliah/organisasi, lokasi) via `matchesSearch` di `src/lib/datetime.ts`.
- Kalender mini di `/dashboard`: navigasi bulan, sorotan hari ini, dan titik biru pada tanggal deadline tugas; memakai data tugas yang sudah dimuat tanpa tabel/query database baru.

## Rencana berikutnya (belum dibuat)
1. (Opsional, lebih rumit) Push notification via service worker + cron/edge function.
2. (Opsional) Prioritas tugas (rendah/sedang/tinggi) + sorting.
3. (Opsional) PWA / mode mobile, backup JSON.

## Troubleshooting yang pernah muncul
- "permission denied for table": jalankan
  ```sql
  grant usage on schema public to anon, authenticated;
  grant select, insert, update, delete on public.courses to authenticated;
  grant select, insert, update, delete on public.tasks to authenticated;
  grant select, insert, update, delete on public.activities to authenticated;
  ```
- "Could not find the table ... in the schema cache": tabel belum dibuat. Jalankan `supabase/schema.sql` (atau bagian tabel yang kurang) di SQL Editor, lalu `notify pgrst, 'reload schema';`
- Push Git gagal "Invalid username or token": hapus kredensial lama lewat Git Credential Manager lalu push ulang.
- Email reset masuk spam / terbatas: atur SMTP sendiri di Supabase → Auth → SMTP.
- Auth redirect salah: atur Supabase → Authentication → URL Configuration: Site URL = URL Vercel, Redirect URLs = `https://kuliah-planner-taupe.vercel.app/**` dan `http://localhost:3000/**`.

## Cara melanjutkan di chat baru
Tempel isi dokumen ini (atau minta agen membaca `PROJECT-NOTES.md`), lalu sebutkan fitur berikutnya yang ingin dikerjakan.
