"use client";

import { useState, useEffect, useCallback } from "react";
import {
  MONTH_NAMES,
  DAY_NAMES,
  DAY_NAMES_SHORT,
  getWeekNumber,
  getWeekdayGrid,
  formatDateKey,
  getAllNotes,
  fetchAllNotes,
  type Note,
} from "@/lib/calendar";
import DayView from "./DayView";
import SearchBar from "./SearchBar";

const bp = process.env.NEXT_PUBLIC_BASE_PATH || "";

export default function MonthCalendar() {
  const [year, setYear] = useState(2027);
  const [month, setMonth] = useState(0);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [allNotes, setAllNotes] = useState<Record<string, Note[]>>({});
  const [screenSize, setScreenSize] = useState<"phone" | "tablet" | "desktop">("desktop");
  const [today, setToday] = useState<string>("");
  const [showYearView, setShowYearView] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  useEffect(() => {
    setAllNotes(getAllNotes());
    fetchAllNotes().then(setAllNotes);
    const now = new Date();
    setToday(formatDateKey(now.getFullYear(), now.getMonth(), now.getDate()));
    const check = () => {
      const w = window.innerWidth;
      if (w < 768) setScreenSize("phone");
      else if (w < 1200) setScreenSize("tablet");
      else setScreenSize("desktop");
    };
    check();
    window.addEventListener("resize", check);

    checkBackupReminder();
    tryAutoBackup();

    return () => window.removeEventListener("resize", check);
  }, []);

  const [showBackupPrompt, setShowBackupPrompt] = useState(false);
  const [backupDaysAgo, setBackupDaysAgo] = useState(0);

  function checkBackupReminder() {
    const notes = getAllNotes();
    if (Object.keys(notes).length === 0) return;
    const lastBackup = localStorage.getItem("agenda-last-backup");
    if (!lastBackup) {
      setShowBackupPrompt(true);
      setBackupDaysAgo(0);
      return;
    }
    const diffDays = Math.floor((Date.now() - new Date(lastBackup).getTime()) / 86400000);
    if (diffDays >= 7) {
      setShowBackupPrompt(true);
      setBackupDaysAgo(diffDays);
    }
  }

  function doRestoreBackup() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result as string);
          const existing = getAllNotes();
          for (const [date, notes] of Object.entries(data)) {
            if (!existing[date]) existing[date] = [];
            for (const note of notes as Note[]) {
              if (!existing[date].find((n: Note) => n.id === note.id)) {
                existing[date].push(note);
              }
            }
          }
          localStorage.setItem("agenda-notes", JSON.stringify(existing));
          setAllNotes(getAllNotes());
          setBackupMsg("✓ Notas restauradas correctamente");
          setTimeout(() => setBackupMsg(null), 4000);
        } catch {
          setBackupMsg("Error: archivo no válido");
          setTimeout(() => setBackupMsg(null), 4000);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  function doBackupNow() {
    const notes = getAllNotes();
    const json = JSON.stringify(notes, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agenda-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    localStorage.setItem("agenda-last-backup", new Date().toISOString());
    setShowBackupPrompt(false);
    setBackupMsg("✓ Copia guardada. Guárdala en iCloud Drive.");
    setTimeout(() => setBackupMsg(null), 5000);
  }

  function tryAutoBackup() {
    const notes = getAllNotes();
    if (Object.keys(notes).length === 0) return;
    fetch("/api/backup/check")
      .then((r) => { if (r.ok) return r.json(); throw new Error(); })
      .then(() => {
        return fetch("/api/backup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(notes),
        });
      })
      .then((r) => { if (r.ok) return r.json(); throw new Error(); })
      .then(() => {
        localStorage.setItem("agenda-last-backup", new Date().toISOString());
        setShowBackupPrompt(false);
        setBackupMsg("✓ Copia guardada en el Mac");
        setTimeout(() => setBackupMsg(null), 4000);
      })
      .catch(() => {});
  }

  const refreshNotes = useCallback(() => {
    setAllNotes(getAllNotes());
    fetchAllNotes().then(setAllNotes);
  }, []);

  const weeks = getWeekdayGrid(year, month);

  const isFirstMonth = year === 2026 && month === 11;
  const isLastMonth = year === 2027 && month === 11;

  const prevMonth = () => {
    if (isFirstMonth) return;
    if (month === 0) {
      setYear(2026);
      setMonth(11);
    } else {
      setMonth(month - 1);
    }
  };
  const nextMonth = () => {
    if (isLastMonth) return;
    if (year === 2026 && month === 11) {
      setYear(2027);
      setMonth(0);
    } else {
      setMonth(month + 1);
    }
  };


  if (showYearView) {
    const monthEntries: { y: number; m: number; label: string }[] = [
      { y: 2026, m: 11, label: "Diciembre 2026" },
      ...MONTH_NAMES.map((name, i) => ({ y: 2027, m: i, label: name })),
    ];

    return (
      <div className="min-h-screen bg-white flex flex-col">
        <header className="bg-white border-b border-blue-border px-3 md:px-5 lg:px-8 py-2.5 md:py-3 flex items-center justify-between no-print">
          <div className="flex items-center gap-2 md:gap-3">
            {showBackupPrompt && (
              <button
                type="button"
                onClick={doBackupNow}
                className="relative w-7 h-7 md:w-8 md:h-8 flex items-center justify-center touch-manipulation"
              >
                <span className="absolute inset-0 rounded-full bg-red-500 backup-pulse" />
                <svg className="relative w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </button>
            )}
            <img src={`${bp}/logo.png`} alt="Logo" className="w-7 h-7 md:w-9 md:h-9 lg:w-10 lg:h-10" />
            <h1 className="text-base md:text-lg lg:text-xl font-bold text-gray-700 tracking-wide">
              MI AGENDA <span className="text-orange">2027</span>
            </h1>
          </div>
          <SearchBar />
        </header>
        <div className="bg-blue px-3 md:px-6 py-3 md:py-4 text-center">
          <h2 className="text-white text-2xl md:text-3xl font-bold tracking-wide">Selecciona un mes</h2>
        </div>
        <div className="flex-1 p-4 md:p-8 lg:p-12">
          <div className="grid grid-cols-3 md:grid-cols-4 gap-3 md:gap-4 max-w-3xl mx-auto">
            {monthEntries.map((entry) => {
              const hasNotesInMonth = Object.keys(allNotes).some((key) => {
                const [ky, km] = key.split("-");
                return parseInt(ky) === entry.y && parseInt(km) === entry.m + 1 && allNotes[key].length > 0;
              });
              const isSelected = year === entry.y && month === entry.m;
              const isDec2026 = entry.y === 2026;
              return (
                <button
                  key={`${entry.y}-${entry.m}`}
                  type="button"
                  onClick={() => {
                    setYear(entry.y);
                    setMonth(entry.m);
                    setShowYearView(false);
                  }}
                  className={`
                    relative rounded-xl border-2 p-4 md:p-6 text-center transition-all touch-manipulation
                    active:scale-95
                    ${isDec2026 ? "col-span-3 md:col-span-4" : ""}
                    ${isSelected
                      ? "border-orange bg-orange-light/40 shadow-md"
                      : "border-gray-200 bg-white hover:border-blue hover:shadow-sm active:bg-blue-light/30"
                    }
                  `}
                >
                  <span className={`text-base md:text-lg font-bold ${isSelected ? "text-orange" : "text-gray-700"}`}>
                    {entry.label}
                  </span>
                  {hasNotesInMonth && (
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-orange" />
                  )}
                </button>
              );
            })}
          </div>

        </div>
      </div>
    );
  }

  if (selectedDay !== null) {
    return (
      <DayView
        year={year}
        month={month}
        day={selectedDay}
        onBack={() => {
          setSelectedDay(null);
          refreshNotes();
        }}
      />
    );
  }

  const dayHeaders = screenSize === "phone" ? DAY_NAMES_SHORT : DAY_NAMES;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-blue-border px-3 md:px-5 lg:px-8 py-1.5 md:py-2 flex items-center justify-between no-print">
        <div className="flex items-center gap-2 md:gap-3">
          {showBackupPrompt && (
            <button
              type="button"
              onClick={doBackupNow}
              className="relative w-6 h-6 md:w-7 md:h-7 flex items-center justify-center touch-manipulation"
              title={backupDaysAgo === 0 ? "Sin copia de seguridad" : `${backupDaysAgo} días sin copia`}
            >
              <span className="absolute inset-0 rounded-full bg-red-500 backup-pulse" />
              <svg className="relative w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
          )}
          <img src={`${bp}/logo.png`} alt="Logo" className="w-6 h-6 md:w-8 md:h-8 lg:w-9 lg:h-9" />
          <h1 className="text-sm md:text-base lg:text-lg font-bold text-gray-700 tracking-wide">
            MI AGENDA <span className="text-orange">2027</span>
          </h1>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={doRestoreBackup}
            className="text-gray-400 hover:text-orange transition-colors p-2 touch-manipulation"
            title="Restaurar copia de seguridad"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </button>
          <SearchBar />
        </div>
      </header>

      {/* Backup confirmation */}
      {backupMsg && (
        <div className="px-3 md:px-6 py-2 text-xs md:text-sm text-center bg-green-50 text-green-700">
          {backupMsg}
        </div>
      )}

      {/* Month navigation */}
      <div className="bg-blue px-3 md:px-6 py-1 md:py-1.5 flex items-center justify-between">
        <button
          type="button"
          onClick={prevMonth}
          disabled={isFirstMonth}
          className="text-white text-lg md:text-xl font-bold w-8 h-8 md:w-9 md:h-9 flex items-center justify-center rounded-lg hover:bg-white/20 disabled:opacity-30 transition-colors touch-manipulation"
        >
          &lsaquo;
        </button>
        <button
          type="button"
          onClick={() => setShowYearView(true)}
          className="text-white hover:bg-white/20 active:bg-white/30 px-4 py-0.5 rounded-lg transition-colors touch-manipulation"
        >
          <h2 className="text-base md:text-lg lg:text-xl font-bold tracking-wide">
            {MONTH_NAMES[month]} <span className="text-white/70">{year}</span>
          </h2>
        </button>
        <button
          type="button"
          onClick={nextMonth}
          disabled={isLastMonth}
          className="text-white text-lg md:text-xl font-bold w-8 h-8 md:w-9 md:h-9 flex items-center justify-center rounded-lg hover:bg-white/20 disabled:opacity-30 transition-colors touch-manipulation"
        >
          &rsaquo;
        </button>
      </div>

      {/* Calendar grid */}
      <div className="flex-1 flex flex-col p-1 md:p-3 lg:p-4 relative">
        {/* Watermark */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04] z-0">
          <img src={`${bp}/logo.png`} alt="" className="w-48 md:w-80 lg:w-96" />
        </div>

        <div className="relative z-10 flex-1 flex flex-col">
          {/* Day headers */}
          <div className="grid grid-cols-[28px_repeat(5,1fr)] md:grid-cols-[40px_repeat(5,1fr)] lg:grid-cols-[48px_repeat(5,1fr)] border-b-2 border-blue">
            <div className="p-1 md:p-2 text-[9px] md:text-xs lg:text-sm text-gray-400 font-medium text-center">
              Sem
            </div>
            {dayHeaders.map((day) => (
              <div
                key={day}
                className="p-1 md:p-2 text-[10px] md:text-sm lg:text-base font-semibold text-center uppercase tracking-wider text-blue"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Weeks */}
          {weeks.map((week, wi) => {
            const firstDayInWeek = week.find((d) => d !== null);
            const weekNum = firstDayInWeek
              ? getWeekNumber(year, month, firstDayInWeek)
              : "";

            return (
              <div
                key={wi}
                className="grid grid-cols-[28px_repeat(5,1fr)] md:grid-cols-[40px_repeat(5,1fr)] lg:grid-cols-[48px_repeat(5,1fr)] flex-1 border-b border-gray-200"
              >
                {/* Week number */}
                <div className="flex items-start justify-center pt-1 md:pt-2 text-[9px] md:text-xs lg:text-sm text-gray-400 font-medium border-r border-gray-200">
                  {weekNum}
                </div>

                {/* Day cells */}
                {week.map((day, di) => {
                  if (day === null) {
                    return (
                      <div
                        key={di}
                        className="border-r border-gray-200 last:border-r-0 bg-gray-50/50"
                      />
                    );
                  }

                  const dateKey = formatDateKey(year, month, day);
                  const dayNotes = allNotes[dateKey] || [];
                  const hasNotes = dayNotes.length > 0;
                  const isToday = dateKey === today;

                  const maxPreviewLines = screenSize === "phone" ? 5 : screenSize === "tablet" ? 7 : 8;

                  const SEP = "\u0000";
                  const previewLines: { key: string; html: string }[] = [];
                  for (const note of dayNotes) {
                    const split = note.content
                      .replace(/<div>/gi, SEP)
                      .replace(/<br\s*\/?>/gi, SEP)
                      .replace(/<p>/gi, SEP)
                      .replace(/<\/div>|<\/p>/gi, "")
                      .split(SEP)
                      .filter((s) => s.replace(/<[^>]*>/g, "").trim());
                    if (split.length === 0) {
                      previewLines.push({ key: note.id, html: "" });
                    } else {
                      split.forEach((seg, i) => {
                        previewLines.push({ key: `${note.id}-${i}`, html: seg });
                      });
                    }
                  }

                  return (
                    <div
                      key={di}
                      onClick={() => setSelectedDay(day)}
                      className={`
                        border-r border-gray-200 last:border-r-0 cursor-pointer
                        transition-colors hover:bg-blue-light/50 group relative overflow-hidden
                        min-h-[80px] md:min-h-[130px] lg:min-h-[150px]
                        ${isToday ? "bg-orange-light/60" : ""}
                      `}
                    >
                      {/* Day number */}
                      <div className="flex items-start justify-between px-0.5 pt-0.5 md:px-1 md:pt-0.5">
                        <span
                          className={`text-xs md:text-sm lg:text-base font-bold shrink-0 text-gray-700 ${isToday ? "bg-orange text-white rounded-full w-5 h-5 md:w-6 md:h-6 flex items-center justify-center text-[9px] md:text-xs" : ""}`}
                        >
                          {day}
                        </span>
                        {hasNotes && (
                          <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-orange mt-0.5 shrink-0" />
                        )}
                      </div>

                      {/* Note previews or empty lines */}
                      <div className="px-0.5 md:px-2">
                        {previewLines.length > 0 ? (
                          <div className="space-y-0">
                            {previewLines.slice(0, maxPreviewLines).map((line) => (
                              <div
                                key={line.key}
                                className="border-b border-blue-border/40 truncate text-[9px] md:text-[12px] lg:text-[13px] leading-[15px] md:leading-[19px] lg:leading-[21px] py-0"
                              >
                                {line.html ? (
                                  <span
                                    className="note-preview"
                                    dangerouslySetInnerHTML={{ __html: line.html }}
                                  />
                                ) : (
                                  <span className="text-gray-300 italic">...</span>
                                )}
                              </div>
                            ))}
                            {previewLines.length > maxPreviewLines && (
                              <div className="text-[7px] md:text-[10px] text-orange font-medium mt-0.5">
                                +{previewLines.length - maxPreviewLines} más
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-[4px] md:space-y-[8px]">
                            {[...Array(maxPreviewLines)].map((_, li) => (
                              <div
                                key={li}
                                className="border-b border-blue-border/40 h-0"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 px-3 md:px-6 py-1 text-center text-[9px] md:text-[10px] text-gray-400 no-print">
        MI AGENDA 2027
      </footer>
    </div>
  );
}
