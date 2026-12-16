'use client';

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { Course, DAY_LABEL, DAYS, Schedule } from "@/lib/types";

function shortTime(value: string) {
  return value.slice(0, 5);
}

type Row = {
  courseId: string;
  title: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string;
};

const emptyRow = (): Row => ({
  courseId: "",
  title: "",
  dayOfWeek: 1,
  startTime: "",
  endTime: "",
  room: "",
});

export default function SchedulePage() {
  const [userId, setUserId] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.push("/login");
        return;
      }
      setUserId(data.session.user.id);
      const [courseResult, scheduleResult] = await Promise.all([
        supabase.from("courses").select("*").order("name"),
        supabase
          .from("schedules")
          .select("*")
          .order("day_of_week")
          .order("start_time"),
      ]);
      if (courseResult.error)
        setMessage(`Gagal memuat mata kuliah: ${courseResult.error.message}`);
      else if (courseResult.data) setCourses(courseResult.data);
      if (scheduleResult.error)
        setMessage(`Gagal memuat jadwal: ${scheduleResult.error.message}`);
      else if (scheduleResult.data) setSchedules(scheduleResult.data);
    });
  }, [router]);

  const courseName = (id: string) =>
    courses.find((item) => item.id === id)?.name ?? "Mata kuliah";

  const byDay = useMemo(() => {
    const map = new Map<number, Schedule[]>();
    for (const day of DAYS) map.set(day, []);
    for (const item of schedules) {
      if (!map.has(item.day_of_week)) map.set(item.day_of_week, []);
      map.get(item.day_of_week)!.push(item);
    }
    return map;
  }, [schedules]);

  function resetForm() {
    setRows([emptyRow()]);
    setEditingId(null);
    setShowForm(false);
  }

  function updateRow(index: number, patch: Partial<Row>) {
    setRows((items) =>
      items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function addRow() {
    setRows((items) => [...items, emptyRow()]);
  }

  function removeRow(index: number) {
    setRows((items) =>
      items.length > 1 ? items.filter((_, i) => i !== index) : [emptyRow()],
    );
  }

  function startEdit(item: Schedule) {
    setEditingId(item.id);
    setRows([
      {
        courseId: item.course_id,
        title: item.title ?? "",
        dayOfWeek: item.day_of_week,
        startTime: shortTime(item.start_time),
        endTime: shortTime(item.end_time),
        room: item.room ?? "",
      },
    ]);
    setShowForm(true);
  }

  async function saveSchedule(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    if (rows.some((row) => !row.courseId || !row.startTime || !row.endTime)) {
      setMessage(
        "Lengkapi mata kuliah, jam mulai, dan jam selesai pada setiap baris.",
      );
      return;
    }
    if (rows.some((row) => row.endTime <= row.startTime)) {
      setMessage("Jam selesai harus lebih lambat dari jam mulai pada setiap baris.");
      return;
    }
    if (!userId && !editingId) {
      setMessage("Sesi login belum siap. Muat ulang halaman lalu coba lagi.");
      return;
    }
    const payloads = rows.map((row) => ({
      course_id: row.courseId,
      title: row.title.trim() || null,
      day_of_week: row.dayOfWeek,
      start_time: row.startTime,
      end_time: row.endTime,
      room: row.room.trim() || null,
    }));
    if (editingId) {
      const { data, error } = await supabase
        .from("schedules")
        .update(payloads[0])
        .eq("id", editingId)
        .select()
        .single();
      if (error) {
        setMessage(`Gagal menyimpan perubahan: ${error.message}`);
        return;
      }
      if (data)
        setSchedules((items) =>
          items
            .map((item) => (item.id === editingId ? data : item))
            .sort(
              (a, b) =>
                a.day_of_week - b.day_of_week ||
                a.start_time.localeCompare(b.start_time),
            ),
        );
    } else {
      const { data, error } = await supabase
        .from("schedules")
        .insert(payloads.map((payload) => ({ user_id: userId, ...payload })))
        .select();
      if (error) {
        setMessage(`Gagal menambahkan jadwal: ${error.message}`);
        return;
      }
      if (data) setSchedules((items) =>
        [...items, ...data].sort(
          (a, b) =>
            a.day_of_week - b.day_of_week ||
            a.start_time.localeCompare(b.start_time),
        ),
      );
    }
    resetForm();
  }

  async function deleteSchedule(item: Schedule) {
    if (
      !window.confirm(
        `Hapus jadwal ${courseName(item.course_id)} (${DAY_LABEL[item.day_of_week]})?`,
      )
    )
      return;
    setMessage("");
    const { error } = await supabase
      .from("schedules")
      .delete()
      .eq("id", item.id);
    if (error) {
      setMessage(`Gagal menghapus jadwal: ${error.message}`);
      return;
    }
    setSchedules((items) => items.filter((row) => row.id !== item.id));
  }

  async function logout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <main className="min-h-screen bg-[#f6f7fb] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5">
          <div>
            <p className="text-sm font-bold tracking-wide text-indigo-600">
              KULIAH PLANNER
            </p>
            <h1 className="text-xl font-bold">Jadwal kuliah</h1>
          </div>
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link
              href="/dashboard"
              className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Tugas
            </Link>
            <Link
              href="/activities"
              className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Kegiatan
            </Link>
            <Link
              href="/schedule"
              className="rounded-xl bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-600"
            >
              Jadwal
            </Link>
            <button
              onClick={logout}
              className="ml-2 text-sm text-slate-500 hover:text-slate-900"
            >
              Keluar
            </button>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl p-6">
        {!isSupabaseConfigured && (
          <div className="mb-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
            Supabase belum terhubung. Isi `.env.local` dan jalankan
            `supabase/schema.sql`, lalu restart server.
          </div>
        )}
        {message && (
          <div className="mb-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700">
            {message}
          </div>
        )}
        {courses.length === 0 && (
          <div className="mb-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
            Tambahkan mata kuliah dulu di halaman{" "}
            <Link href="/dashboard" className="font-semibold underline">
              Tugas
            </Link>{" "}
            sebelum membuat jadwal.
          </div>
        )}

        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold">Jadwal mingguan</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            disabled={courses.length === 0}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            + Tambah jadwal
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={saveSchedule}
            className="mb-6 space-y-3 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm"
          >
            {rows.map((row, index) => (
              <div
                key={index}
                className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 sm:grid-cols-2"
              >
                <div className="flex items-center gap-2 sm:col-span-2">
                  <span className="text-xs font-semibold text-slate-500">
                    Baris {index + 1}
                  </span>
                  {!editingId && rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(index)}
                      aria-label={`Hapus baris ${index + 1}`}
                      className="ml-auto text-xs font-semibold text-slate-400 hover:text-red-500"
                    >
                      Hapus
                    </button>
                  )}
                </div>
                <select
                  value={row.courseId}
                  onChange={(e) =>
                    updateRow(index, { courseId: e.target.value })
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value="">Pilih mata kuliah</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.name}
                    </option>
                  ))}
                </select>
                <input
                  value={row.title}
                  onChange={(e) => updateRow(index, { title: e.target.value })}
                  placeholder="Label sesi (Teori / Praktikum) — opsional"
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
                <select
                  value={row.dayOfWeek}
                  onChange={(e) =>
                    updateRow(index, { dayOfWeek: Number(e.target.value) })
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2"
                >
                  {DAYS.map((day) => (
                    <option key={day} value={day}>
                      {DAY_LABEL[day]}
                    </option>
                  ))}
                </select>
                <input
                  value={row.room}
                  onChange={(e) => updateRow(index, { room: e.target.value })}
                  placeholder="Ruangan / lokasi (opsional)"
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
                <label className="flex items-center gap-2 text-sm text-slate-500">
                  Mulai
                  <input
                    type="time"
                    value={row.startTime}
                    onChange={(e) =>
                      updateRow(index, { startTime: e.target.value })
                    }
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2"
                  />
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-500">
                  Selesai
                  <input
                    type="time"
                    value={row.endTime}
                    onChange={(e) =>
                      updateRow(index, { endTime: e.target.value })
                    }
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2"
                  />
                </label>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2">
              {!editingId && (
                <button
                  type="button"
                  onClick={addRow}
                  className="rounded-xl border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
                >
                  + Tambah baris
                </button>
              )}
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl bg-slate-100 px-3 py-2 font-semibold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-3 py-2 font-semibold text-white"
                >
                  {editingId
                    ? "Simpan perubahan"
                    : rows.length > 1
                      ? `Simpan ${rows.length} jadwal`
                      : "Simpan jadwal"}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {DAYS.map((day) => {
            const items = byDay.get(day) ?? [];
            return (
              <section
                key={day}
                className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
              >
                <h3 className="mb-3 flex items-center justify-between text-sm font-bold text-slate-700">
                  {DAY_LABEL[day]}
                  {items.length > 0 && (
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-600">
                      {items.length}
                    </span>
                  )}
                </h3>
                <div className="space-y-2">
                  {items.map((item) => {
                    const course = courses.find(
                      (row) => row.id === item.course_id,
                    );
                    return (
                      <article
                        key={item.id}
                        className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: course?.color ?? "#6366f1",
                            }}
                          />
                          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">
                            {course?.name ?? "Mata kuliah"}
                          </p>
                          <button
                            onClick={() => startEdit(item)}
                            aria-label={`Edit jadwal ${course?.name ?? "mata kuliah"}`}
                            className="text-slate-300 hover:text-indigo-600"
                          >
                            ✎
                          </button>
                          <button
                            onClick={() => deleteSchedule(item)}
                            aria-label={`Hapus jadwal ${course?.name ?? "mata kuliah"}`}
                            className="text-slate-300 hover:text-red-500"
                          >
                            ×
                          </button>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {shortTime(item.start_time)}–
                          {shortTime(item.end_time)}
                          {item.title ? ` · ${item.title}` : ""}
                          {item.room ? ` · ${item.room}` : ""}
                        </p>
                      </article>
                    );
                  })}
                  {items.length === 0 && (
                    <p className="text-xs text-slate-400">Kosong</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
