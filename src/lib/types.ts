export type TaskStatus = "todo" | "progress" | "done";

export type TaskKind = "pr" | "tugas" | "kuis" | "ujian" | "proyek" | "lainnya";

export type TaskPriority = "low" | "medium" | "high";

export interface Course {
  id: string;
  user_id: string;
  name: string;
  code: string | null;
  semester: string | null;
  color: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  kind: TaskKind;
  due_date: string | null;
  status: TaskStatus;
  notes: string | null;
  link: string | null;
  priority: TaskPriority;
  created_at: string;
}

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: "Rendah",
  medium: "Sedang",
  high: "Tinggi",
};

export const PRIORITY_ORDER: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export const KIND_LABEL: Record<TaskKind, string> = {
  pr: "PR",
  tugas: "Tugas",
  kuis: "Kuis",
  ujian: "Ujian",
  proyek: "Proyek",
  lainnya: "Lainnya",
};

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "Belum",
  progress: "Proses",
  done: "Selesai",
};

export type ActivityCategory =
  | "organisasi"
  | "ukm"
  | "kepanitiaan"
  | "lomba"
  | "seminar"
  | "lainnya";

export type ActivityStatus = "planned" | "ongoing" | "done";

export interface Activity {
  id: string;
  user_id: string;
  title: string;
  category: ActivityCategory;
  organizer: string | null;
  event_date: string | null;
  location: string | null;
  status: ActivityStatus;
  notes: string | null;
  created_at: string;
}

export const ACTIVITY_CATEGORY_LABEL: Record<ActivityCategory, string> = {
  organisasi: "Organisasi",
  ukm: "UKM",
  kepanitiaan: "Kepanitiaan",
  lomba: "Lomba",
  seminar: "Seminar",
  lainnya: "Lainnya",
};

export const ACTIVITY_STATUS_LABEL: Record<ActivityStatus, string> = {
  planned: "Terjadwal",
  ongoing: "Berjalan",
  done: "Selesai",
};

export interface Schedule {
  id: string;
  user_id: string;
  course_id: string;
  title: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room: string | null;
  created_at: string;
}

export const DAY_LABEL: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
  7: "Minggu",
};

export const DAYS: number[] = [1, 2, 3, 4, 5, 6, 7];
