import { parseTrDate } from "@/lib/utils";

export function taskDate(task: any): Date | null {
  const raw = String(task?.dueDate || task?.time || "").split(" ")[0];
  if (!raw) return null;
  return parseTrDate(raw);
}

export function taskDayKey(task: any): string {
  const raw = String(task?.dueDate || task?.time || "").split(" ")[0];
  return raw || "";
}

export function todayTaskKey(date = new Date()): string {
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

export function taskDaysFromToday(task: any, date = new Date()): number | null {
  const due = taskDate(task);
  if (!due) return null;
  const today = new Date(date);
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return Math.ceil((due.getTime() - today.getTime()) / 86400000);
}

export function isOpenTask(task: any): boolean {
  return !["Tamamlandı", "İptal"].includes(String(task?.status || ""));
}

export function isDueTask(task: any, date = new Date()): boolean {
  const diff = taskDaysFromToday(task, date);
  return isOpenTask(task) && diff !== null && diff <= 0;
}

export function dueTasks(tasks: any[], date = new Date()): any[] {
  return tasks
    .filter((task) => isDueTask(task, date))
    .sort((a, b) => {
      const aDiff = taskDaysFromToday(a, date) ?? 0;
      const bDiff = taskDaysFromToday(b, date) ?? 0;
      if (aDiff !== bDiff) return aDiff - bDiff;
      return String(a.time || "").localeCompare(String(b.time || ""), "tr");
    });
}

