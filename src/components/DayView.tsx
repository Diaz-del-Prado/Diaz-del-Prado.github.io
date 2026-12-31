"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  MONTH_NAMES,
  DAY_NAMES,
  formatDateKey,
  getNotesForDate,
  fetchNotesForDate,
  saveNote,
  deleteNote,
  type Note,
} from "@/lib/calendar";

const bp = process.env.NEXT_PUBLIC_BASE_PATH || "";

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 10);
}

interface DayViewProps {
  year: number;
  month: number;
  day: number;
  onBack: () => void;
}

export default function DayView({ year, month, day, onBack }: DayViewProps) {
  const dateKey = formatDateKey(year, month, day);
  const [notes, setNotes] = useState<Note[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const toolbarTouched = useRef(false);
  const editingIdRef = useRef<string | null>(null);
  const notesRef = useRef<Note[]>([]);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  notesRef.current = notes;
  editingIdRef.current = editingId;

  const dayOfWeek = new Date(year, month, day).getDay();
  const dayName = DAY_NAMES[dayOfWeek === 0 ? 6 : dayOfWeek - 1];
  const hasPrevDay = day > 1;
  const hasNextDay = day < new Date(year, month + 1, 0).getDate();

  const flushEditor = useCallback((noteId: string) => {
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
      blurTimer.current = null;
    }
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
    }
    if (!editorRef.current) return;
    if (editingIdRef.current !== noteId) return;
    const content = editorRef.current.innerHTML;
    const note = notesRef.current.find((n) => n.id === noteId);
    if (!note) return;
    const updated = { ...note, content, updatedAt: new Date().toISOString() };
    saveNote(updated);
    setNotes((prev) => prev.map((n) => (n.id === noteId ? updated : n)));
  }, []);

  useEffect(() => {
    setNotes(getNotesForDate(dateKey));
    fetchNotesForDate(dateKey).then(setNotes);
  }, [dateKey]);

  useEffect(() => {
    if (editingId && editorRef.current) {
      setTimeout(() => editorRef.current?.focus(), 100);
    }
  }, [editingId]);

  const addNote = useCallback(() => {
    if (editingIdRef.current) {
      flushEditor(editingIdRef.current);
    }
    const newNote: Note = {
      id: generateId(),
      date: dateKey,
      content: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    saveNote(newNote);
    setNotes((prev) => [...prev, newNote]);
    setEditingId(newNote.id);
  }, [dateKey, flushEditor]);

  const saveCurrentNote = useCallback(
    (noteId: string) => {
      flushEditor(noteId);
      setEditingId(null);
    },
    [flushEditor]
  );

  const startEditing = useCallback((noteId: string) => {
    if (editingIdRef.current && editingIdRef.current !== noteId) {
      flushEditor(editingIdRef.current);
    }
    setEditingId(noteId);
  }, [flushEditor]);

  const removeNote = useCallback(
    (noteId: string) => {
      if (blurTimer.current) {
        clearTimeout(blurTimer.current);
        blurTimer.current = null;
      }
      deleteNote(dateKey, noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      if (editingIdRef.current === noteId) setEditingId(null);
    },
    [dateKey]
  );

  const scheduleAutosave = useCallback((noteId: string) => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      autosaveTimer.current = null;
      if (editingIdRef.current !== noteId) return;
      if (!editorRef.current) return;
      const content = editorRef.current.innerHTML;
      const note = notesRef.current.find((n) => n.id === noteId);
      if (!note) return;
      const updated = { ...note, content, updatedAt: new Date().toISOString() };
      saveNote(updated);
      setNotes((prev) => prev.map((n) => (n.id === noteId ? updated : n)));
    }, 2000);
  }, []);

  const execCommand = useCallback((cmd: string, value?: string) => {
    toolbarTouched.current = true;
    document.execCommand(cmd, false, value);
    setTimeout(() => {
      editorRef.current?.focus();
      toolbarTouched.current = false;
    }, 50);
    if (editingIdRef.current) scheduleAutosave(editingIdRef.current);
  }, [scheduleAutosave]);

  const handleEditorBlur = useCallback(
    (noteId: string) => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
      blurTimer.current = setTimeout(() => {
        blurTimer.current = null;
        if (toolbarTouched.current) return;
        if (editingIdRef.current !== noteId) return;
        flushEditor(noteId);
        setEditingId(null);
      }, 300);
    },
    [flushEditor]
  );

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <header className="bg-white border-b border-blue-border px-4 md:px-6 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-gray-600 active:text-orange transition-colors touch-manipulation"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          <span className="text-sm font-medium">Volver al mes</span>
        </button>
        <div className="flex items-center gap-3">
          <img src={`${bp}/logo.png`} alt="Logo" className="w-8 h-8" />
          <span className="text-sm font-bold text-gray-700">MI AGENDA <span className="text-orange">2027</span></span>
        </div>
      </header>

      <div className="bg-blue px-4 md:px-6 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => hasPrevDay && onBack()}
          disabled={!hasPrevDay}
          className="text-white text-xl font-bold w-10 h-10 flex items-center justify-center rounded-lg active:bg-white/20 disabled:opacity-30 touch-manipulation"
        >
          &lsaquo;
        </button>
        <div className="text-center">
          <h2 className="text-white text-xl md:text-2xl font-bold">
            {dayName}, {day} de {MONTH_NAMES[month]}
          </h2>
          <p className="text-white/70 text-xs">{year}</p>
        </div>
        <button
          type="button"
          onClick={() => hasNextDay && onBack()}
          disabled={!hasNextDay}
          className="text-white text-xl font-bold w-10 h-10 flex items-center justify-center rounded-lg active:bg-white/20 disabled:opacity-30 touch-manipulation"
        >
          &rsaquo;
        </button>
      </div>

      <div className="flex-1 p-4 md:p-6 max-w-3xl mx-auto w-full">
        {editingId && (
          <div className="bg-gray-50 rounded-lg border border-gray-200 p-2 mb-4 flex items-center gap-1 flex-wrap sticky top-0 z-20">
            <ToolbarButton onAction={() => execCommand("bold")} label="Negrita">
              <span className="font-bold">B</span>
            </ToolbarButton>
            <ToolbarButton onAction={() => execCommand("italic")} label="Cursiva">
              <span className="italic">I</span>
            </ToolbarButton>
            <ToolbarButton onAction={() => execCommand("underline")} label="Subrayar">
              <span className="underline">U</span>
            </ToolbarButton>
            <div className="w-px h-6 bg-gray-300 mx-1" />
            <ToolbarButton onAction={() => execCommand("foreColor", "#e87a20")} label="Naranja">
              <span className="w-4 h-4 rounded-full bg-orange inline-block" />
            </ToolbarButton>
            <ToolbarButton onAction={() => execCommand("foreColor", "#4a9fd5")} label="Azul">
              <span className="w-4 h-4 rounded-full bg-blue inline-block" />
            </ToolbarButton>
            <ToolbarButton onAction={() => execCommand("foreColor", "#dc2626")} label="Rojo">
              <span className="w-4 h-4 rounded-full bg-red-600 inline-block" />
            </ToolbarButton>
            <ToolbarButton onAction={() => execCommand("foreColor", "#1a1a1a")} label="Negro">
              <span className="w-4 h-4 rounded-full bg-gray-800 inline-block" />
            </ToolbarButton>
            <div className="w-px h-6 bg-gray-300 mx-1" />
            <ToolbarButton onAction={() => execCommand("hiliteColor", "#fef08a")} label="Amarillo">
              <span className="w-4 h-4 rounded inline-block" style={{ backgroundColor: "#fef08a" }} />
            </ToolbarButton>
            <ToolbarButton onAction={() => execCommand("hiliteColor", "#86efac")} label="Verde">
              <span className="w-4 h-4 rounded inline-block" style={{ backgroundColor: "#86efac" }} />
            </ToolbarButton>
            <ToolbarButton onAction={() => execCommand("hiliteColor", "#ffb347")} label="Naranja fosfo">
              <span className="w-4 h-4 rounded inline-block" style={{ backgroundColor: "#ffb347" }} />
            </ToolbarButton>
            <ToolbarButton onAction={() => execCommand("removeFormat")} label="Limpiar">
              <span className="text-xs">✕</span>
            </ToolbarButton>
          </div>
        )}

        <div className="space-y-3">
          {notes.map((note) => (
            <div key={note.id} className="border border-gray-200 rounded-lg overflow-hidden">
              {editingId === note.id ? (
                <div>
                  <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    className="p-4 min-h-[150px] focus:outline-none text-gray-700"
                    style={{
                      backgroundImage: "repeating-linear-gradient(transparent, transparent 31px, #a8d4f040 31px, #a8d4f040 32px)",
                      backgroundSize: "100% 32px",
                      lineHeight: "32px",
                      WebkitUserSelect: "text",
                      userSelect: "text",
                      WebkitTouchCallout: "default",
                    }}
                    dangerouslySetInnerHTML={{ __html: note.content }}
                    onBlur={() => handleEditorBlur(note.id)}
                    onInput={() => scheduleAutosave(note.id)}
                  />
                  <div className="border-t border-gray-200 px-3 py-2 flex justify-between items-center bg-gray-50">
                    <button
                      type="button"
                      onClick={() => removeNote(note.id)}
                      className="text-sm px-3 py-2 text-red-500 active:text-red-700 touch-manipulation"
                    >
                      Eliminar
                    </button>
                    <button
                      type="button"
                      onClick={() => saveCurrentNote(note.id)}
                      className="text-sm px-5 py-2 bg-orange text-white rounded-md active:bg-orange-dark transition-colors font-medium touch-manipulation"
                    >
                      Guardar
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => startEditing(note.id)}
                  className="p-4 min-h-[60px] cursor-pointer active:bg-blue-light/30 transition-colors touch-manipulation"
                  style={{
                    backgroundImage: "repeating-linear-gradient(transparent, transparent 31px, #a8d4f040 31px, #a8d4f040 32px)",
                    backgroundSize: "100% 32px",
                    lineHeight: "32px",
                  }}
                >
                  {note.content ? (
                    <div className="text-gray-700" dangerouslySetInnerHTML={{ __html: note.content }} />
                  ) : (
                    <p className="text-gray-400 italic">Toca para escribir...</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={addNote}
          className="mt-4 w-full border-2 border-dashed border-blue-border rounded-lg p-5 text-blue active:bg-blue-light/30 active:border-blue transition-colors flex items-center justify-center gap-2 text-base font-medium touch-manipulation"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Añadir anotación
        </button>
      </div>
    </div>
  );
}

function ToolbarButton({
  onAction,
  label,
  children,
}: {
  onAction: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onTouchStart={(e) => {
        e.preventDefault();
        onAction();
      }}
      onMouseDown={(e) => {
        e.preventDefault();
        onAction();
      }}
      aria-label={label}
      className="w-10 h-10 flex items-center justify-center rounded active:bg-gray-300 hover:bg-gray-200 transition-colors text-gray-600 select-none touch-manipulation"
    >
      {children}
    </button>
  );
}
