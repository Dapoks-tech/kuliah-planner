'use client';

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { Course, DAY_LABEL, DAYS, Schedule } from "@/lib/types";

function shortTime(value: string) {
  return value.slice(0, 5);
}

export default function SchedulePage() {
  const [userId, setUserId] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [room, setRoom] = useState("");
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
    setCourseId("");
    setTitle("");
    setDayOfWeek(1);
    setStartTime("");
    setEndTime("");
    setRoom("");
    setEditingId(null);
    setShowForm(false);
  }

  function startEdit(item: Schedule) {
    setEditingId(item.id);
    setCourseId(item.course_id);
    setTitle(item.title ?? "");
    setDayOfWeek(item.day_of_week);
    setStartTime(shortTime(item.start_time));
    setEndTime(shortTime(item.end_time));
    setRoom(item.room ?? "");
    setShowForm(true);
  }

  async function saveSchedule(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    if (!courseId || !startTime || !endTime) {
      setMessage("Lengkapi mata kuliah, jam mulai, dan jam selesai.");
      return;
    }
    if (!userId && !editingId) {
      setMessage("Sesi login belum siap. Muat ulang halaman lalu coba lagi.");
      return;
    }
    const payload = {
      course_id: courseId,
      title: title.trim() || null,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      room: room.trim() || null,
    };
    if (editingId) {
      const { data, error } = await supabase
        .from("schedules")
        .update(payload)
        .eq("id", editingId)
        .select()
        .single();
      if (error) {
        setMessage(`Gagal menyimpan perubahan: ${error.message}`);
        return;
      }
      if (data)
        setSchedules((items) =>
          items.map((item) => (item.id === editingId ? data : item)),
        );
    } else {
      const { data, error } = await supabase
        .from("schedules")
        .insert({ user_id: userId, ...payload })
        .select()
        .single();
      if (error) {
        setMessage(`Gagal menambahkan jadwal: ${error.message}`);
        return;
      }
      if (data) setSchedules((items) => [...items, data]);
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
            className="mb-6 grid gap-3 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:grid-cols-2"
          >
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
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
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Label sesi (contoh: Teori / Praktikum) — opsional"
              className="rounded-xl border border-slate-200 px-3 py-2"
            />
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="rounded-xl border border-slate-200 px-3 py-2"
            >
              {DAYS.map((day) => (
                <option key={day} value={day}>
                  {DAY_LABEL[day]}
                </option>
              ))}
            </select>
            <input
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="Ruangan / lokasi (opsional)"
              className="rounded-xl border border-slate-200 px-3 py-2"
            />
            <label className="flex items-center gap-2 text-sm text-slate-500">
              Mulai
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2"
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-500">
              Selesai
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2"
              />
            </label>
            <div className="flex gap-2 sm:col-span-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl bg-slate-100 px-3 py-2 font-semibold text-slate-600"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-3 py-2 font-semibold text-white"
              >
                {editingId ? "Simpan perubahan" : "Simpan jadwal"}
              </button>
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
                            aria-label="Edit jadwal"
                            className="text-slate-300 hover:text-indigo-600"
                          >
                            ✎
                          </button>
                          <button
                            onClick={() => deleteSchedule(item)}
                            aria-label="Hapus jadwal"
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
