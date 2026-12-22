# Kuliah Planner — Catatan Proyek (Handoff)

## Ringkasan
Website untuk menampung tugas kuliah, deadline, mata kuliah, kegiatan kemahasiswaan, dan jadwal kuliah mingguan.

## Tautan
- Live: https://kuliah-planner-taupe.vercel.app
- Repo: https://github.com/Dapoks-tech/kuliah-planner
- Lokal: `D:\kuliah planner`
- Supabase project: https://xtvzyscqmhnxunqquiyu.supabase.co

## Tech stack
- Next.js 16.5 App Router + React 19 + TypeScript
- Tailwind CSS v4
- Supabase Auth + Postgres via `@supabase/supabase-js`
- Hosting: Vercel, auto-deploy dari branch `master`
- Tidak memakai middleware/proxy

## Struktur file kunci
```text
src/app/page.tsx                 Landing page
src/app/login/page.tsx           Login, daftar, dan lupa sandi
src/app/reset-password/page.tsx  Set sandi baru dari tautan email
src/app/dashboard/page.tsx       Tugas, mata kuliah, kalender, pencarian
src/app/activities/page.tsx      Kegiatan kemahasiswaan dan pencarian
src/app/schedule/page.tsx        Jadwal kuliah mingguan
src/lib/supabase.ts              Supabase client
src/lib/types.ts                 Tipe dan label data
src/lib/datetime.ts              Helper tanggal dan pencarian
src/lib/ics.ts                   Ekspor iCalendar tanpa dependency
supabase/schema.sql              Skema DB, RLS, index, dan grant
```

## Environment variables
Disimpan di `.env.local` dan tidak di-commit:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Nilai yang sama harus tersedia di Vercel → Settings → Environment Variables.

## Database
Tabel: `courses`, `tasks`, `activities`, `schedules`.

Semua tabel memakai RLS dengan kepemilikan `auth.uid() = user_id`. Relasi:
- `tasks.course_id -> courses.id` dengan `ON DELETE SET NULL`
- `schedules.course_id -> courses.id` dengan `ON DELETE CASCADE`

Jika schema cache atau permission bermasalah, jalankan ulang `supabase/schema.sql` di Supabase SQL Editor, lalu:
```sql
notify pgrst, 'reload schema';
```

## Fitur selesai
- Auth: daftar, masuk, keluar, lupa sandi, reset sandi via email
- Tugas: tambah, edit, ubah status, hapus, filter status, badge deadline, prioritas Rendah/Sedang/Tinggi dengan sorting prioritas
- Mata kuliah: tambah dan hapus; tugas terkait menjadi `Umum`
- Kegiatan kemahasiswaan: tambah, edit, ubah status, hapus, filter status dan kategori
- Catatan, link, lokasi, dan organisasi pada item terkait
- Ekspor `.ics` untuk tugas dan kegiatan yang belum selesai, termasuk alarm H-1
- Jadwal kuliah mingguan Senin–Minggu dengan mata kuliah, sesi, hari, jam, ruangan, dan label
- Form jadwal mendukung banyak baris sekaligus dan lebih dari satu mata kuliah pada hari yang sama
- Pengingat in-app untuk item terlambat, hari ini, dan besok
- Ringkasan deadline dan kegiatan mendatang
- Pencarian client-side pada tugas dan kegiatan
- Kalender mini dashboard dengan navigasi bulan, sorotan hari ini, dan titik deadline

## Perubahan sesi terbaru
Commit `567fe5c` — `fix: strengthen password length and signup redirect`:
- Menaikkan validasi `minLength` sandi dari 6 ke 8 di halaman login dan reset-password.
- Menambahkan `emailRedirectTo` ke `${window.location.origin}/login` pada `signUp`.
- `npm run lint` dan `npm run build` berhasil.
- Penegakan server tetap di Supabase Dashboard: Confirm email aktif, minimum password length 8+, Redirect URLs berisi domain Vercel dan `http://localhost:3000/**`.

Commit `72f6f6e` — `feat: add task priority`:
- Menambah kolom `tasks.priority` (`low`/`medium`/`high`, default `medium`) di `supabase/schema.sql` (termasuk `alter table ... add column if not exists` untuk DB lama).
- Menambah pilihan prioritas di form tugas, badge prioritas di daftar, dan opsi urutan "Urut: Prioritas" di dashboard.
- `npm run lint` berhasil. `npm run build` berhasil.
- Migrasi wajib dijalankan di Supabase SQL Editor sebelum dipakai: `alter table public.tasks add column if not exists priority text not null default 'medium' check (priority in ('low','medium','high'));`

Commit `404d872` — `docs: update handoff notes through 764ec08`:
- Memperbarui `PROJECT-NOTES.md` sampai commit `764ec08`, sudah di-push ke `master`.

Commit `764ec08` — `fix: sort schedule after editing`:
- Mengurutkan ulang state jadwal berdasarkan hari dan jam setelah jadwal diedit di `src/app/schedule/page.tsx`.
- `npm run lint` berhasil.
- `npm run build` berhasil.
- Commit sudah di-push ke `master`; Vercel melakukan auto-deploy.

Commit `f7b775f` — `chore: tweak supabase config message on login`:
- Memperbarui pesan konfigurasi Supabase pada halaman login di `src/app/login/page.tsx`.
- Commit dibuat lokal, tetapi belum di-push sebelum commit `764ec08`.

Commit `173e565` — `fix: improve schedule validation and downloads`:
- Mengubah atribut root HTML menjadi `lang="id"` di `src/app/layout.tsx`.
- Menambahkan validasi agar jam selesai jadwal lebih lambat daripada jam mulai di `src/app/schedule/page.tsx`.
- Mengurutkan state jadwal berdasarkan hari dan jam setelah insert banyak baris.
- Memperjelas `aria-label` tombol edit dan hapus jadwal dengan nama mata kuliah.
- Menunda `URL.revokeObjectURL` setelah ekspor `.ics` agar download tidak dibatalkan browser.
- `npm run lint` berhasil.
- `npm run build` berhasil.
- Commit sudah di-push ke `master`; Vercel melakukan auto-deploy.

## Cara menjalankan lokal
```powershell
cd "D:\kuliah planner"
npm run dev
```

Buka `http://localhost:3000`.

Validasi kualitas:
```powershell
npm run lint
npm run build
```

## Deploy
```powershell
git add -A
git commit -m "..."
git push origin master
```

Vercel auto-deploy dari `master`.

## Rencana berikutnya
1. Prioritas tugas rendah/sedang/tinggi dan sorting.
2. PWA atau mode mobile serta backup JSON.
3. Push notification via service worker + cron/edge function; fitur ini paling rumit dan membutuhkan VAPID keys, tabel subscription, serta scheduler.

## Troubleshooting
- `permission denied for table`: jalankan grant pada `supabase/schema.sql`.
- `Could not find the table ... in the schema cache`: jalankan schema lalu `notify pgrst, 'reload schema';`.
- Push Git gagal `Invalid username or token`: hapus kredensial lama melalui Git Credential Manager lalu push ulang.
- Email reset masuk spam: atur SMTP sendiri di Supabase → Auth → SMTP.
- Auth redirect salah: atur Site URL dan Redirect URLs di Supabase → Authentication → URL Configuration untuk URL Vercel dan `http://localhost:3000/**`.

## Status sesi
Catatan ini mencakup seluruh fitur sampai commit `764ec08`. Perubahan berikutnya harus ditambahkan di bagian `Perubahan sesi terbaru` dan diuji dengan lint/build sebelum commit.
