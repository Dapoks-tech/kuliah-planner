import { Activity, Course, Task } from "./types";

export type IcsEvent = {
  uid: string;
  start: Date;
  end: Date;
  summary: string;
  description?: string;
  location?: string;
};

function escapeText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function formatDate(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function foldLine(line: string) {
  if (line.length <= 74) return line;
  const parts: string[] = [line.slice(0, 74)];
  let rest = line.slice(74);
  while (rest.length > 73) {
    parts.push(" " + rest.slice(0, 73));
    rest = rest.slice(73);
  }
  if (rest) parts.push(" " + rest);
  return parts.join("\r\n");
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60000);
}

export function buildIcs(events: IcsEvent[], calendarName = "Kuliah Planner") {
  const stamp = formatDate(new Date());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kuliah Planner//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
  ];
  for (const event of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${event.uid}`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${formatDate(event.start)}`);
    lines.push(`DTEND:${formatDate(event.end)}`);
    lines.push(`SUMMARY:${escapeText(event.summary)}`);
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
    if (event.description)
      lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    lines.push("BEGIN:VALARM");
    lines.push("TRIGGER:-P1D");
    lines.push("ACTION:DISPLAY");
    lines.push(`DESCRIPTION:${escapeText(event.summary)}`);
    lines.push("END:VALARM");
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

export function tasksToEvents(tasks: Task[], courses: Course[]): IcsEvent[] {
  return tasks
    .filter((task) => task.due_date && task.status !== "done")
    .map((task) => {
      const start = new Date(task.due_date as string);
      const course =
        courses.find((item) => item.id === task.course_id)?.name ?? "Umum";
      const details = [course, task.notes, task.link]
        .filter(Boolean)
        .join("\n");
      return {
        uid: `task-${task.id}@kuliah-planner`,
        start,
        end: addMinutes(start, 30),
        summary: task.title,
        description: details,
      };
    });
}

export function activitiesToEvents(activities: Activity[]): IcsEvent[] {
  return activities
    .filter((activity) => activity.event_date && activity.status !== "done")
    .map((activity) => {
      const start = new Date(activity.event_date as string);
      const details = [activity.organizer, activity.notes]
        .filter(Boolean)
        .join("\n");
      return {
        uid: `activity-${activity.id}@kuliah-planner`,
        start,
        end: addMinutes(start, 60),
        summary: activity.title,
        description: details,
        location: activity.location ?? undefined,
      };
    });
}

export function downloadIcs(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
