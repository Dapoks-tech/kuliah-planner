'use client';

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { daysUntil, matchesSearch, reminderLabel, toDateInput } from "@/lib/datetime";
import { buildIcs, downloadIcs, tasksToEvents } from "@/lib/ics";
import { Course, KIND_LABEL, PRIORITY_LABEL, PRIORITY_ORDER, STATUS_LABEL, Task, TaskKind, TaskPriority, TaskStatus } from "@/lib/types";

const kinds: TaskKind[] = ["pr", "tugas", "kuis", "ujian", "proyek", "lainnya"];
const priorities: TaskPriority[] = ["high", "medium", "low"];
const PRIORITY_STYLE: Record<TaskPriority, string> = {
  high: "bg-red-50 text-red-600",
  medium: "bg-amber-50 text-amber-600",
  low: "bg-slate-100 text-slate-500",
};
const colors = ["#6366f1", "#06b6d4", "#f97316", "#ec4899", "#22c55e"];

function dueLabel(value: string | null) {
  if (!value) return "Tanpa deadline";
  const days = daysUntil(value);
  if (days < 0) return "Terlambat";
  if (days === 0) return "Hari ini";
  if (days === 1) return "Besok";
  return `${days} hari lagi`;
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function Dashboard() {
  const [userId, setUserId] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<TaskKind>("tugas");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [courseId, setCourseId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [link, setLink] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState<"due" | "priority">("due");
  const [search, setSearch] = useState("");
  const [calendarDate, setCalendarDate] = useState(() => new Date(0));
  const [todayKey, setTodayKey] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [newCourse, setNewCourse] = useState("");
  const [message, setMessage] = useState("");
  const router = useRouter();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const now = new Date();
      setCalendarDate(now);
      setTodayKey(dateKey(now));
    }, 0);
    if (!isSupabaseConfigured) return () => window.clearTimeout(timer);
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.push("/login"); return; }
      setUserId(data.session.user.id);
      const [taskResult, courseResult] = await Promise.all([
        supabase.from("tasks").select("*").order("due_date", { ascending: true, nullsFirst: false }),
        supabase.from("courses").select("*").order("name"),
      ]);
      if (taskResult.error) setMessage(`Gagal memuat tugas: ${taskResult.error.message}`);
      else if (taskResult.data) setTasks(taskResult.data);
      if (courseResult.error) setMessage(`Gagal memuat mata kuliah: ${courseResult.error.message}`);
      else if (courseResult.data) setCourses(courseResult.data);
    });
    return () => window.clearTimeout(timer);
  }, [router]);

  const visibleTasks = useMemo(() => {
    const list = tasks.filter((task) =>
      (filter === "all" || task.status === filter) &&
      matchesSearch(search, [task.title, task.notes, task.kind, courses.find((course) => course.id === task.course_id)?.name]),
    );
    const compareDue = (a: Task, b: Task) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");
    return sort === "priority"
      ? [...list].sort((a, b) => PRIORITY_ORDER[a.priority ?? "medium"] - PRIORITY_ORDER[b.priority ?? "medium"] || compareDue(a, b))
      : [...list].sort(compareDue);
  }, [tasks, filter, sort, search, courses]);
  const stats = { total: tasks.length, open: tasks.filter((task) => task.status !== "done").length, done: tasks.filter((task) => task.status === "done").length };
  const urgentTasks = tasks.filter((task) => task.status !== "done" && reminderLabel(task.due_date));
  const upcomingTasks = tasks.filter((task) => task.status !== "done" && task.due_date && daysUntil(task.due_date) > 1).slice(0, 5);

  const calendarDays = useMemo(() => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: Math.ceil((firstDay + totalDays) / 7) * 7 }, (_, index) => {
      const day = index - firstDay + 1;
      return day > 0 && day <= totalDays ? new Date(year, month, day) : null;
    });
  }, [calendarDate]);
  const taskDates = useMemo(() => new Set(tasks.filter((task) => task.due_date).map((task) => dateKey(new Date(task.due_date as string)))), [tasks]);

  function resetForm() {
    setTitle(""); setKind("tugas"); setPriority("medium"); setCourseId(""); setDueDate(""); setNotes(""); setLink(""); setEditingId(null); setShowForm(false);
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setTitle(task.title);
    setKind(task.kind);
    setPriority(task.priority ?? "medium");
    setCourseId(task.course_id ?? "");
    setDueDate(task.due_date ? toDateInput(task.due_date) : "");
    setNotes(task.notes ?? "");
    setLink(task.link ?? "");
    setShowForm(true);
  }

  async function saveTask(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !userId) return;
    const payload = { title: title.trim(), kind, priority, course_id: courseId || null, due_date: dueDate ? new Date(`${dueDate}T23:59:00`).toISOString() : null, notes: notes.trim() || null, link: link.trim() || null };
    if (editingId) {
      const { data, error } = await supabase.from("tasks").update(payload).eq("id", editingId).select().single();
      if (error) { setMessage(error.message); return; }
      if (data) setTasks((items) => items.map((item) => item.id === editingId ? data : item).sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")));
    } else {
      const { data, error } = await supabase.from("tasks").insert({ user_id: userId, ...payload }).select().single();
      if (error) { setMessage(error.message); return; }
      if (data) setTasks((items) => [...items, data].sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")));
    }
    resetForm();
  }

  async function updateStatus(task: Task, status: TaskStatus) {
    const { error } = await supabase.from("tasks").update({ status }).eq("id", task.id);
    if (!error) setTasks((items) => items.map((item) => item.id === task.id ? { ...item, status } : item));
  }

  async function deleteTask(task: Task) {
    if (!window.confirm("Hapus tugas ini?")) return;
    const { error } = await supabase.from("tasks").delete().eq("id", task.id);
    if (!error) setTasks((items) => items.filter((item) => item.id !== task.id));
  }

  async function addCourse(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    if (!newCourse.trim()) return;
    if (!userId) {
      setMessage("Sesi login belum siap. Muat ulang halaman lalu coba lagi.");
      return;
    }
    const { data, error } = await supabase.from("courses").insert({ user_id: userId, name: newCourse.trim(), color: colors[courses.length % colors.length] }).select().single();
    if (error) {
      setMessage(`Gagal menambahkan mata kuliah: ${error.message}`);
      return;
    }
    if (data) { setCourses((items) => [...items, data]); setNewCourse(""); }
  }

  async function deleteCourse(course: Course) {
    if (!window.confirm(`Hapus mata kuliah "${course.name}"?`)) return;
    setMessage("");
    const { error } = await supabase.from("courses").delete().eq("id", course.id);
    if (error) {
      setMessage(`Gagal menghapus mata kuliah: ${error.message}`);
      return;
    }
    setCourses((items) => items.filter((item) => item.id !== course.id));
    setTasks((items) => items.map((item) => item.course_id === course.id ? { ...item, course_id: null } : item));
    if (courseId === course.id) setCourseId("");
  }

  function exportTasks() { downloadIcs("tugas-kuliah.ics", buildIcs(tasksToEvents(tasks, courses), "Tugas Kuliah")); }

  async function logout() { await supabase.auth.signOut(); router.push("/login"); }

  return <main className="min-h-screen bg-[#f6f7fb] text-slate-900"><header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5"><div><p className="text-sm font-bold tracking-wide text-indigo-600">KULIAH PLANNER</p><h1 className="text-xl font-bold">Dashboard tugas</h1></div><nav className="flex items-center gap-2 sm:gap-4"><Link href="/dashboard" className="rounded-xl bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-600">Tugas</Link><Link href="/activities" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Kegiatan</Link><Link href="/schedule" className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Jadwal</Link><button onClick={logout} className="ml-2 text-sm text-slate-500 hover:text-slate-900">Keluar</button></nav></div></header><div className="mx-auto max-w-6xl p-6">
    {!isSupabaseConfigured && <div className="mb-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">Supabase belum terhubung. Isi `.env.local` dari `.env.example`, jalankan `supabase/schema.sql`, lalu restart server.</div>}
     {message && <div className="mb-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{message}</div>}
     {urgentTasks.length > 0 && <section aria-label="Pengingat deadline" className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4"><h2 className="font-bold text-amber-900">Pengingat deadline</h2><ul className="mt-2 space-y-1 text-sm text-amber-800">{urgentTasks.map((task) => <li key={task.id}>{reminderLabel(task.due_date)}: {task.title}</li>)}</ul></section>}
     <div className="grid gap-4 sm:grid-cols-3"><Stat label="Total tugas" value={stats.total} color="text-indigo-600" /><Stat label="Belum selesai" value={stats.open} color="text-orange-500" /><Stat label="Selesai" value={stats.done} color="text-emerald-500" /></div>
     <section className="mt-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center justify-between"><h2 className="font-bold">Kalender</h2><div className="flex items-center gap-3"><button type="button" onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1))} className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label="Bulan sebelumnya">‹</button><span className="text-sm font-semibold capitalize">{calendarDate.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</span><button type="button" onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1))} className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label="Bulan berikutnya">›</button></div></div><div className="grid grid-cols-7 text-center text-xs font-semibold text-slate-400">{["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((day) => <span key={day} className="py-2">{day}</span>)}{calendarDays.map((day, index) => <span key={index} className={`relative py-2 text-sm ${day && dateKey(day) === todayKey ? "font-bold text-indigo-600" : "text-slate-600"}`}>{day?.getDate() ?? ""}{day && taskDates.has(dateKey(day)) && <i className="absolute bottom-0 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-indigo-500" />}</span>)}</div><p className="mt-3 text-xs text-slate-400">Titik biru menandakan ada deadline tugas.</p></section>
     <section className="mt-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><h2 className="font-bold">Deadline mendatang</h2>{upcomingTasks.length ? <ul className="mt-3 grid gap-2 sm:grid-cols-2">{upcomingTasks.map((task) => <li key={task.id} className="flex justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm"><span className="truncate">{task.title}</span><span className="shrink-0 text-slate-500">{dueLabel(task.due_date)}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Tidak ada deadline mendatang.</p>}</section>
    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]"><section><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Daftar tugas</h2><div className="flex gap-2"><button onClick={exportTasks} className="rounded-xl border border-indigo-200 bg-white px-4 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50">Ekspor .ics</button><button onClick={() => setShowForm(!showForm)} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">+ Tambah tugas</button></div></div>
      {showForm && <form onSubmit={saveTask} className="mb-5 grid gap-3 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:grid-cols-2"><input autoFocus required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nama tugas" className="rounded-xl border border-slate-200 px-3 py-2 sm:col-span-2" /><select value={kind} onChange={(e) => setKind(e.target.value as TaskKind)} className="rounded-xl border border-slate-200 px-3 py-2">{kinds.map((item) => <option key={item} value={item}>{KIND_LABEL[item]}</option>)}</select><select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} aria-label="Prioritas" className="rounded-xl border border-slate-200 px-3 py-2">{priorities.map((item) => <option key={item} value={item}>Prioritas {PRIORITY_LABEL[item]}</option>)}</select><select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2"><option value="">Pilih mata kuliah</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select><input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2" /><input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link (opsional)" className="rounded-xl border border-slate-200 px-3 py-2" /><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan (opsional)" className="rounded-xl border border-slate-200 px-3 py-2 sm:col-span-2" /><div className="flex gap-2 sm:col-span-2">{editingId && <button type="button" onClick={resetForm} className="rounded-xl bg-slate-100 px-3 py-2 font-semibold text-slate-600">Batal</button>}<button className="rounded-xl bg-slate-900 px-3 py-2 font-semibold text-white">{editingId ? "Simpan perubahan" : "Simpan tugas"}</button></div></form>}
       <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari tugas, mata kuliah, atau catatan..." aria-label="Cari tugas" className="mb-4 w-full rounded-xl border border-slate-200 bg-white px-4 py-3" />
        <div className="mb-4 flex flex-wrap items-center gap-2"><div className="flex gap-2 overflow-auto">{[["all", "Semua"], ["todo", "Belum"], ["progress", "Proses"], ["done", "Selesai"]].map(([value, label]) => <button key={value} onClick={() => setFilter(value)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${filter === value ? "bg-indigo-600 text-white" : "bg-white text-slate-500"}`}>{label}</button>)}</div><select value={sort} onChange={(e) => setSort(e.target.value as "due" | "priority")} aria-label="Urutkan tugas" className="ml-auto rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"><option value="due">Urut: Deadline</option><option value="priority">Urut: Prioritas</option></select></div>
      <div className="space-y-3">{visibleTasks.map((task) => <article key={task.id} className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><button onClick={() => updateStatus(task, task.status === "done" ? "todo" : "done")} className={`h-5 w-5 shrink-0 rounded-full border-2 ${task.status === "done" ? "border-emerald-500 bg-emerald-500" : "border-slate-300"}`}>{task.status === "done" && <span className="text-xs text-white">✓</span>}</button><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className={`font-semibold ${task.status === "done" ? "text-slate-400 line-through" : "text-slate-800"}`}>{task.title}</h3><span className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-600">{KIND_LABEL[task.kind]}</span><span className={`rounded-md px-2 py-1 text-xs font-medium ${PRIORITY_STYLE[task.priority ?? "medium"]}`}>{PRIORITY_LABEL[task.priority ?? "medium"]}</span></div><p className="mt-1 text-sm text-slate-500">{courses.find((course) => course.id === task.course_id)?.name ?? "Umum"} · {dueLabel(task.due_date)}</p>{task.notes && <p className="mt-1 text-sm text-slate-600">{task.notes}</p>}{task.link && <a href={task.link} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm text-indigo-600 hover:underline">Buka link</a>}</div><select value={task.status} onChange={(e) => updateStatus(task, e.target.value as TaskStatus)} className="hidden rounded-lg border border-slate-200 px-2 py-1 text-xs sm:block">{Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><button onClick={() => startEdit(task)} aria-label={`Edit ${task.title}`} className="text-slate-300 hover:text-indigo-600">✎</button><button onClick={() => deleteTask(task)} className="text-slate-300 hover:text-red-500">×</button></article>)}{visibleTasks.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">Belum ada tugas. Tambahkan tugas pertamamu.</div>}</div>
    </section><aside className="h-fit rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><h2 className="font-bold">Mata kuliah</h2><form onSubmit={addCourse} className="mt-4 flex gap-2"><input required value={newCourse} onChange={(e) => setNewCourse(e.target.value)} placeholder="Contoh: Basis Data" className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" /><button type="submit" className="rounded-lg bg-indigo-600 px-3 text-white">+</button></form><div className="mt-4 space-y-3">{courses.map((course) => <div key={course.id} className="flex items-center justify-between gap-2 text-sm"><div className="flex min-w-0 items-center gap-3"><span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: course.color ?? "#6366f1" }} /><span className="truncate">{course.name}</span></div><button type="button" onClick={() => deleteCourse(course)} aria-label={`Hapus ${course.name}`} className="text-slate-300 hover:text-red-500">×</button></div>)}{courses.length === 0 && <p className="text-sm text-slate-400">Belum ada mata kuliah.</p>}</div></aside></div></div></main>;
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) { return <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className={`mt-2 text-3xl font-bold ${color}`}>{value}</p></div>; }
