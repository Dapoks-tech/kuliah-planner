const pad = (n: number) => String(n).padStart(2, "0");

export function toDateInput(value: string) {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toDateTimeInput(value: string) {
  const d = new Date(value);
  return `${toDateInput(value)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function daysUntil(value: string, now = new Date()) {
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOfDay(new Date(value)) - startOfDay(now)) / 86400000);
}

export function reminderLabel(value: string | null) {
  if (!value) return null;
  const days = daysUntil(value);
  if (days < 0) return "Terlambat";
  if (days === 0) return "Deadline hari ini";
  if (days === 1) return "Deadline besok";
  return null;
}

export function matchesSearch(query: string, values: Array<string | null | undefined>) {
  const normalized = query.trim().toLocaleLowerCase("id-ID");
  return !normalized || values.some((value) => value?.toLocaleLowerCase("id-ID").includes(normalized));
}
