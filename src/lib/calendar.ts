import { supabase } from "./supabase";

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

interface DbNote {
  id: string;
  date: string;
  content: string;
  created_at: string;
  updated_at: string;
}

function dbToNote(row: DbNote): Note {
  return {
    id: row.id,
    date: row.date,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// --- Cache local (lectura instantánea) ---

function getLocalNotes(): Record<string, Note[]> {
  if (typeof window === "undefined") return {};
  return JSON.parse(localStorage.getItem("agenda-notes") || "{}");
}

function setLocalNotes(all: Record<string, Note[]>) {
  localStorage.setItem("agenda-notes", JSON.stringify(all));
}

// --- Supabase (persistencia real) ---

export async function fetchAllNotes(): Promise<Record<string, Note[]>> {
  const { data, error } = await supabase
    .from("agenda_notes")
    .select("*")
    .order("created_at", { ascending: true });

  if (error || !data) {
    return getLocalNotes();
  }

  const grouped: Record<string, Note[]> = {};
  for (const row of data as DbNote[]) {
    const note = dbToNote(row);
    if (!grouped[note.date]) grouped[note.date] = [];
    grouped[note.date].push(note);
  }

  setLocalNotes(grouped);
  return grouped;
}

export async function fetchNotesForDate(date: string): Promise<Note[]> {
  const { data, error } = await supabase
    .from("agenda_notes")
    .select("*")
    .eq("date", date)
    .order("created_at", { ascending: true });

  if (error || !data) {
    const local = getLocalNotes();
    return local[date] || [];
  }

  const notes = (data as DbNote[]).map(dbToNote);

  const local = getLocalNotes();
  local[date] = notes;
  setLocalNotes(local);

  return notes;
}

export async function saveNote(note: Note): Promise<void> {
  // Actualizar caché local inmediatamente
  const local = getLocalNotes();
  if (!local[note.date]) local[note.date] = [];
  const idx = local[note.date].findIndex((n) => n.id === note.id);
  if (idx >= 0) {
    local[note.date][idx] = note;
  } else {
    local[note.date].push(note);
  }
  setLocalNotes(local);

  // Guardar en Supabase
  await supabase.from("agenda_notes").upsert({
    id: note.id,
    date: note.date,
    content: note.content,
    created_at: note.createdAt,
    updated_at: note.updatedAt,
  });
}

export async function deleteNote(date: string, noteId: string): Promise<void> {
  // Borrar de caché local
  const local = getLocalNotes();
  if (local[date]) {
    local[date] = local[date].filter((n) => n.id !== noteId);
    if (local[date].length === 0) delete local[date];
  }
  setLocalNotes(local);

  // Borrar de Supabase
  await supabase.from("agenda_notes").delete().eq("id", noteId);
}

// --- Funciones sincronas para lectura rápida desde caché ---

export function getAllNotes(): Record<string, Note[]> {
  return getLocalNotes();
}

export function getNotesForDate(date: string): Note[] {
  const all = getLocalNotes();
  return all[date] || [];
}

// --- Búsqueda ---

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
