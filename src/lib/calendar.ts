export const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export const DAY_NAMES = [
  "Lunes", "Martes", "Miércoles", "Jueves", "Viernes",
];

export const DAY_NAMES_SHORT = [
  "Lun", "Mar", "Mié", "Jue", "Vie",
];

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export function getFirstDayOfMonth(year: number, month: number): number {
  const day = new Date(year, month, 1).getDay();
  const mondayBased = day === 0 ? 6 : day - 1;
  return Math.min(mondayBased, 4);
}

export function getWeekdayGrid(year: number, month: number): (number | null)[][] {
  const daysInMonth = getDaysInMonth(year, month);
  const weeks: (number | null)[][] = [];
  let currentWeek: (number | null)[] = [null, null, null, null, null];

  for (let d = 1; d <= daysInMonth; d++) {
    const jsDay = new Date(year, month, d).getDay();
    const weekdayIdx = jsDay === 0 ? 6 : jsDay - 1;
    if (weekdayIdx >= 5) continue;
    if (weekdayIdx === 0 && currentWeek.some((v) => v !== null)) {
      weeks.push(currentWeek);
      currentWeek = [null, null, null, null, null];
    }
    currentWeek[weekdayIdx] = d;
  }
  if (currentWeek.some((v) => v !== null)) {
    weeks.push(currentWeek);
  }
  return weeks;
}

export function getWeekNumber(year: number, month: number, day: number): number {
  const date = new Date(year, month, day);
  const startOfYear = new Date(year, 0, 1);
  const dayOfYear = Math.floor((date.getTime() - startOfYear.getTime()) / 86400000) + 1;
  const startDay = startOfYear.getDay() || 7;
  return Math.ceil((dayOfYear + startDay - 1) / 7);
}

export function formatDateKey(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export interface Note {
  id: string;
  date: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export function getNotesForDate(date: string): Note[] {
  if (typeof window === "undefined") return [];
  const all = JSON.parse(localStorage.getItem("agenda-notes") || "{}");
  return all[date] || [];
}

export function saveNote(note: Note): void {
  const all = JSON.parse(localStorage.getItem("agenda-notes") || "{}");
  if (!all[note.date]) all[note.date] = [];
  const idx = all[note.date].findIndex((n: Note) => n.id === note.id);
  if (idx >= 0) {
    all[note.date][idx] = note;
  } else {
    all[note.date].push(note);
  }
  localStorage.setItem("agenda-notes", JSON.stringify(all));
}

export function deleteNote(date: string, noteId: string): void {
  const all = JSON.parse(localStorage.getItem("agenda-notes") || "{}");
  if (all[date]) {
    all[date] = all[date].filter((n: Note) => n.id !== noteId);
    if (all[date].length === 0) delete all[date];
  }
  localStorage.setItem("agenda-notes", JSON.stringify(all));
}

export function getAllNotes(): Record<string, Note[]> {
  if (typeof window === "undefined") return {};
  return JSON.parse(localStorage.getItem("agenda-notes") || "{}");
}

export function searchNotes(query: string): { date: string; note: Note }[] {
  const all = getAllNotes();
  const results: { date: string; note: Note }[] = [];
  const q = query.toLowerCase();
  for (const [date, notes] of Object.entries(all)) {
    for (const note of notes) {
      const text = note.content.replace(/<[^>]*>/g, "").toLowerCase();
      if (text.includes(q)) {
        results.push({ date, note });
      }
    }
  }
  return results.sort((a, b) => a.date.localeCompare(b.date));
}
