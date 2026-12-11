'use client';

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { daysUntil, matchesSearch, reminderLabel, toDateTimeInput } from "@/lib/datetime";
import { activitiesToEvents, buildIcs, downloadIcs } from "@/lib/ics";
import {
  Activity,
  ACTIVITY_CATEGORY_LABEL,
  ACTIVITY_STATUS_LABEL,
  ActivityCategory,
  ActivityStatus,
} from "@/lib/types";

const categories: ActivityCategory[] = [
  "organisasi",
  "ukm",
  "kepanitiaan",
  "lomba",
  "seminar",
  "lainnya",
];

function formatEventDate(value: string | null) {
  if (!value) return "Jadwal belum ditentukan";
  const date = new Date(value);
  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ActivitiesPage() {
  const [userId, setUserId] = useState("");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ActivityCategory>("organisasi");
  const [organizer, setOrganizer] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [search, setSearch] = useState("");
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
      const { data: rows, error } = await supabase
        .from("activities")
        .select("*")
        .order("event_date", { ascending: true, nullsFirst: false });
      if (error) setMessage(`Gagal memuat kegiatan: ${error.message}`);
      else if (rows) setActivities(rows);
    });
  }, [router]);

  const visibleActivities = useMemo(
    () =>
      activities.filter(
        (item) =>
          (filterStatus === "all" || item.status === filterStatus) &&
          (filterCategory === "all" || item.category === filterCategory) &&
          matchesSearch(search, [item.title, item.organizer, item.location, item.notes, item.category]),
      ),
    [activities, filterStatus, filterCategory, search],
  );

  const stats = {
    total: activities.length,
    upcoming: activities.filter((item) => item.status !== "done").length,
    done: activities.filter((item) => item.status === "done").length,
  };
  const urgentActivities = activities.filter((item) => item.status !== "done" && reminderLabel(item.event_date));
  const upcomingActivities = activities.filter((item) => item.status !== "done" && item.event_date && daysUntil(item.event_date) > 1).slice(0, 5);

  function resetForm() {
    setTitle("");
    setCategory("organisasi");
    setOrganizer("");
    setEventDate("");
    setLocation("");
    setNotes("");
    setEditingId(null);
    setShowForm(false);
  }

  function startEdit(activity: Activity) {
    setEditingId(activity.id);
    setTitle(activity.title);
    setCategory(activity.category);
    setOrganizer(activity.organizer ?? "");
    setEventDate(activity.event_date ? toDateTimeInput(activity.event_date) : "");
    setLocation(activity.location ?? "");
    setNotes(activity.notes ?? "");
    setShowForm(true);
  }

  async function saveActivity(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    if (!title.trim()) return;
    if (!userId && !editingId) {
      setMessage("Sesi login belum siap. Muat ulang halaman lalu coba lagi.");
      return;
    }
    const payload = {
      title: title.trim(),
      category,
      organizer: organizer.trim() || null,
      event_date: eventDate ? new Date(eventDate).toISOString() : null,
      location: location.trim() || null,
      notes: notes.trim() || null,
    };
    if (editingId) {
      const { data, error } = await supabase
        .from("activities")
        .update(payload)
        .eq("id", editingId)
        .select()
        .single();
      if (error) {
        setMessage(`Gagal menyimpan perubahan: ${error.message}`);
        return;
      }
      if (data) {
        setActivities((items) =>
          items
            .map((item) => (item.id === editingId ? data : item))
            .sort((a, b) =>
              (a.event_date ?? "9999").localeCompare(b.event_date ?? "9999"),
            ),
        );
      }
    } else {
      const { data, error } = await supabase
        .from("activities")
        .insert({ user_id: userId, ...payload })
        .select()
        .single();
      if (error) {
        setMessage(`Gagal menambahkan kegiatan: ${error.message}`);
        return;
      }
      if (data) {
        setActivities((items) =>
          [...items, data].sort((a, b) =>
            (a.event_date ?? "9999").localeCompare(b.event_date ?? "9999"),
          ),
        );
      }
    }
    resetForm();
  }

  async function updateStatus(activity: Activity, status: ActivityStatus) {
    setMessage("");
    const { error } = await supabase
      .from("activities")
      .update({ status })
      .eq("id", activity.id);
    if (error) {
      setMessage(`Gagal memperbarui status: ${error.message}`);
      return;
    }
    setActivities((items) =>
      items.map((item) => (item.id === activity.id ? { ...item, status } : item)),
    );
  }

  async function deleteActivity(activity: Activity) {
    if (!window.confirm(`Hapus kegiatan "${activity.title}"?`)) return;
    setMessage("");
    const { error } = await supabase
      .from("activities")
      .delete()
      .eq("id", activity.id);
    if (error) {
      setMessage(`Gagal menghapus kegiatan: ${error.message}`);
      return;
    }
    setActivities((items) => items.filter((item) => item.id !== activity.id));
  }

  function exportActivities() {
    downloadIcs(
      "kegiatan-kuliah.ics",
      buildIcs(activitiesToEvents(activities), "Kegiatan Kemahasiswaan"),
    );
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
            <h1 className="text-xl font-bold">Kegiatan kemahasiswaan</h1>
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
              className="rounded-xl bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-600"
            >
              Kegiatan
            </Link>
            <Link
              href="/schedule"
              className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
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
            Supabase belum terhubung. Isi `.env.local` dari `.env.example`,
            jalankan `supabase/schema.sql`, lalu restart server.
          </div>
        )}
        {message && (
          <div className="mb-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700">
            {message}
          </div>
        )}
        {urgentActivities.length > 0 && <section aria-label="Pengingat kegiatan" className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4"><h2 className="font-bold text-amber-900">Pengingat kegiatan</h2><ul className="mt-2 space-y-1 text-sm text-amber-800">{urgentActivities.map((activity) => <li key={activity.id}>{reminderLabel(activity.event_date)}: {activity.title}</li>)}</ul></section>}

        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Total kegiatan" value={stats.total} color="text-indigo-600" />
          <Stat label="Aktif / Terjadwal" value={stats.upcoming} color="text-orange-500" />
          <Stat label="Selesai" value={stats.done} color="text-emerald-500" />
        </div>

        <section className="mt-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><h2 className="font-bold">Kegiatan mendatang</h2>{upcomingActivities.length ? <ul className="mt-3 grid gap-2 sm:grid-cols-2">{upcomingActivities.map((activity) => <li key={activity.id} className="flex justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm"><span className="truncate">{activity.title}</span><span className="shrink-0 text-slate-500">{formatEventDate(activity.event_date)}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Tidak ada kegiatan mendatang.</p>}</section>

        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold">Daftar kegiatan</h2>
            <div className="flex gap-2">
              <button
                onClick={exportActivities}
                className="rounded-xl border border-indigo-200 bg-white px-4 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
              >
                Ekspor .ics
              </button>
              <button
                onClick={() => setShowForm(!showForm)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                + Tambah kegiatan
              </button>
            </div>
          </div>

          {showForm && (
            <form
              onSubmit={saveActivity}
              className="mb-5 grid gap-3 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:grid-cols-2"
            >
              <input
                autoFocus
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Nama kegiatan (contoh: Rapat Evaluasi Himpunan)"
                className="rounded-xl border border-slate-200 px-3 py-2 sm:col-span-2"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ActivityCategory)}
                className="rounded-xl border border-slate-200 px-3 py-2"
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {ACTIVITY_CATEGORY_LABEL[item]}
                  </option>
                ))}
              </select>
              <input
                value={organizer}
                onChange={(e) => setOrganizer(e.target.value)}
                placeholder="Organisasi / Divisi (opsional)"
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Lokasi / Link rapat (opsional)"
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan atau peran (opsional)"
                className="rounded-xl border border-slate-200 px-3 py-2 sm:col-span-2"
              />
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
                  {editingId ? "Simpan perubahan" : "Simpan kegiatan"}
                </button>
              </div>
            </form>
          )}

          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari kegiatan, organisasi, lokasi, atau catatan..." aria-label="Cari kegiatan" className="mb-4 w-full rounded-xl border border-slate-200 bg-white px-4 py-3" />
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2 overflow-auto">
              {[
                ["all", "Semua"],
                ["planned", "Terjadwal"],
                ["ongoing", "Berjalan"],
                ["done", "Selesai"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setFilterStatus(value)}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${
                    filterStatus === value
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-500"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"
            >
              <option value="all">Semua kategori</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {ACTIVITY_CATEGORY_LABEL[item]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {visibleActivities.map((activity) => (
              <article
                key={activity.id}
                className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
              >
                <button
                  onClick={() =>
                    updateStatus(
                      activity,
                      activity.status === "done" ? "planned" : "done",
                    )
                  }
                  aria-label={`Tandai ${activity.title}`}
                  className={`mt-1 h-5 w-5 shrink-0 rounded-full border-2 ${
                    activity.status === "done"
                      ? "border-emerald-500 bg-emerald-500"
                      : "border-slate-300"
                  }`}
                >
                  {activity.status === "done" && (
                    <span className="text-xs text-white">✓</span>
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3
                      className={`font-semibold ${
                        activity.status === "done"
                          ? "text-slate-400 line-through"
                          : "text-slate-800"
                      }`}
                    >
                      {activity.title}
                    </h3>
                    <span className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-600">
                      {ACTIVITY_CATEGORY_LABEL[activity.category]}
                    </span>
                    {activity.organizer && (
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                        {activity.organizer}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {formatEventDate(activity.event_date)}
                    {activity.location ? ` · ${activity.location}` : ""}
                  </p>
                  {activity.notes && (
                    <p className="mt-1 text-sm text-slate-600">{activity.notes}</p>
                  )}
                </div>
                <select
                  value={activity.status}
                  onChange={(e) =>
                    updateStatus(activity, e.target.value as ActivityStatus)
                  }
                  className="hidden rounded-lg border border-slate-200 px-2 py-1 text-xs sm:block"
                >
                  {Object.entries(ACTIVITY_STATUS_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => startEdit(activity)}
                  aria-label={`Edit ${activity.title}`}
                  className="text-slate-300 hover:text-indigo-600"
                >
                  ✎
                </button>
                <button
                  onClick={() => deleteActivity(activity)}
                  aria-label={`Hapus ${activity.title}`}
                  className="text-slate-300 hover:text-red-500"
                >
                  ×
                </button>
              </article>
            ))}
            {visibleActivities.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
                Belum ada kegiatan. Tambahkan jadwal organisasi, UKM, atau
                kepanitiaanmu.
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-2 text-3xl font-bold ${color}`}>{value}</p>
    </div>
  );
}
