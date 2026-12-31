"use client";

import { useState, useRef, useEffect } from "react";
import { searchNotes, MONTH_NAMES } from "@/lib/calendar";

interface SearchResult {
  date: string;
  note: { id: string; content: string };
}

export default function SearchBar() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  const handleSearch = (q: string) => {
    setQuery(q);
    if (q.trim().length >= 2) {
      setResults(searchNotes(q.trim()));
    } else {
      setResults([]);
    }
  };

  const formatDate = (dateStr: string) => {
    const [, m, d] = dateStr.split("-");
    return `${parseInt(d)} de ${MONTH_NAMES[parseInt(m) - 1]}`;
  };

  const highlightMatch = (html: string, q: string) => {
    const text = html.replace(/<[^>]*>/g, "");
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx < 0) return text.substring(0, 80);
    const start = Math.max(0, idx - 20);
    const end = Math.min(text.length, idx + q.length + 40);
    const before = text.substring(start, idx);
    const match = text.substring(idx, idx + q.length);
    const after = text.substring(idx + q.length, end);
    return `${start > 0 ? "..." : ""}${before}<mark class="bg-yellow-200 rounded px-0.5">${match}</mark>${after}${end < text.length ? "..." : ""}`;
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-gray-500 hover:text-orange transition-colors p-2"
        title="Buscar"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </button>
    );
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 z-40"
        onClick={() => {
          setOpen(false);
          setQuery("");
          setResults([]);
        }}
      />

      {/* Search panel */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-white shadow-xl border-b border-gray-200">
        <div className="max-w-2xl mx-auto p-4">
          <div className="flex items-center gap-3">
            <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Buscar nombre o texto en las anotaciones..."
              className="flex-1 text-base outline-none text-gray-700 placeholder:text-gray-400"
            />
            <button
              onClick={() => {
                setOpen(false);
                setQuery("");
                setResults([]);
              }}
              className="text-gray-400 hover:text-gray-600 p-1"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Results */}
          {query.trim().length >= 2 && (
            <div className="mt-3 max-h-[60vh] overflow-y-auto">
              {results.length === 0 ? (
                <p className="text-sm text-gray-400 py-4 text-center">
                  No se encontraron resultados para &ldquo;{query}&rdquo;
                </p>
              ) : (
                <div className="space-y-1">
                  <p className="text-xs text-gray-400 mb-2">
                    {results.length} resultado{results.length !== 1 ? "s" : ""}
                  </p>
                  {results.map((r) => (
                    <div
                      key={`${r.date}-${r.note.id}`}
                      className="p-3 rounded-lg hover:bg-blue-light/40 transition-colors cursor-pointer border border-gray-100"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <svg className="w-4 h-4 text-orange shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span className="text-sm font-semibold text-orange">
                          {formatDate(r.date)}
                        </span>
                      </div>
                      <p
                        className="text-sm text-gray-600 leading-relaxed"
                        dangerouslySetInnerHTML={{
                          __html: highlightMatch(r.note.content, query),
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
