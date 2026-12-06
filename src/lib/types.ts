export type TaskStatus = "todo" | "progress" | "done";

export type TaskKind = "pr" | "tugas" | "kuis" | "ujian" | "proyek" | "lainnya";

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
  created_at: string;
}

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
