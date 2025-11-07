"use client";

import React, { useEffect, useMemo, useState } from "react";

/* ----------------------------- Types & Props ----------------------------- */

export type BookStatus =
  | "Idea"
  | "Planning"
  | "Drafting"
  | "Editing"
  | "Marketing"
  | "Complete";

export type Book = {
  id: string;
  title: string;
  genre?: string;
  expectedPubDate?: string; // free text or YYYY-MM-DD
  status: BookStatus;
  notes?: string;
  order?: number; // manual ordering
};

export type UpcomingBooksState = {
  books: Book[];
};

type ViewMode = "compact" | "detailed";

export default function UpcomingBooksList({
  storageKey,
  initial,
}: {
  storageKey: string; // e.g. "upcoming-books"
  initial: UpcomingBooksState;
}) {
  /* ------------------------------- Helpers ------------------------------- */

  const btn =
    "rounded-lg border border-slate-700 bg-slate-900/40 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-500 hover:bg-slate-900";
  const input =
    "rounded-lg border border-slate-700 bg-slate-900/40 px-3 py-1.5 text-sm text-slate-200 placeholder-slate-400";
  const inputSmall =
    "rounded-md border border-slate-700 bg-slate-900/40 px-2 py-1 text-sm text-slate-200 placeholder-slate-400 w-full";

  const newId = () =>
    globalThis.crypto?.randomUUID?.() ??
    `b_${Math.random().toString(36).slice(2, 10)}`;

  const readLocal = <T,>(key: string): T | null => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  };
  const writeLocal = (key: string, v: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
  };

  const sanitizeStatus = (s?: string): BookStatus => {
    const x = String(s ?? "Idea").trim().toLowerCase();
    const map: Record<string, BookStatus> = {
      idea: "Idea",
      planning: "Planning",
      drafting: "Drafting",
      editing: "Editing",
      marketing: "Marketing",
      complete: "Complete",
    };
    return map[x] ?? "Idea";
  };

  const normalize = (v: any, fallback: UpcomingBooksState): UpcomingBooksState => {
    const arr: Book[] = Array.isArray(v?.books)
      ? v.books.map((b: any, i: number) => ({
          id: b?.id ?? newId(),
          title: String(b?.title ?? `Untitled ${i + 1}`),
          genre: typeof b?.genre === "string" ? b.genre : "",
          expectedPubDate: typeof b?.expectedPubDate === "string" ? b.expectedPubDate : "",
          status: sanitizeStatus(b?.status),
          notes: typeof b?.notes === "string" ? b.notes : "",
          order: Number.isFinite(+b?.order) ? Number(b.order) : i + 1,
        }))
      : [];
    return { books: arr.length ? arr : [...(fallback.books ?? [])] };
  };

  /* -------------------------------- State -------------------------------- */

  const [state, setState] = useState<UpcomingBooksState>(() =>
    normalize(readLocal<UpcomingBooksState>(storageKey) ?? initial, initial)
  );
  const viewKey = `${storageKey}::view`;
  const [view, setView] = useState<ViewMode>(() => readLocal<ViewMode>(viewKey) ?? "compact");

  useEffect(() => {
    writeLocal(storageKey, normalize(state, initial));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    writeLocal(viewKey, view);
  }, [view]);

  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState<"order" | "status" | "date">("order");

  // editor modal state
  type Draft = { id?: string; title: string; genre: string; expectedPubDate: string; status: BookStatus; notes: string; };
  const emptyDraft: Draft = { title: "", genre: "", expectedPubDate: "", status: "Planning", notes: "" };
  const [editing, setEditing] = useState<null | Draft>(null);

  const books = state.books;

  /* ------------------------------- Derived ------------------------------- */

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const base = !query
      ? books
      : books.filter(
          (b) =>
            b.title.toLowerCase().includes(query) ||
            (b.genre ?? "").toLowerCase().includes(query) ||
            (b.status ?? "").toLowerCase().includes(query) ||
            (b.notes ?? "").toLowerCase().includes(query)
        );

    const sorted = [...base];
    if (sortBy === "order") {
      sorted.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    } else if (sortBy === "status") {
      const rank: BookStatus[] = ["Idea", "Planning", "Drafting", "Editing", "Marketing", "Complete"];
      const idx = (s: BookStatus) => rank.indexOf(s);
      sorted.sort((a, b) => idx(a.status) - idx(b.status) || a.title.localeCompare(b.title));
    } else if (sortBy === "date") {
      sorted.sort((a, b) => (a.expectedPubDate ?? "").localeCompare(b.expectedPubDate ?? ""));
    }
    return sorted;
  }, [books, q, sortBy]);

  /* --------------------------------- CRUD -------------------------------- */

  function addBook() {
    setEditing({ ...emptyDraft });
  }

  function startEdit(b: Book) {
    setEditing({
      id: b.id,
      title: b.title,
      genre: b.genre ?? "",
      expectedPubDate: b.expectedPubDate ?? "",
      status: b.status,
      notes: b.notes ?? "",
    });
  }

  function saveDraft(d: Draft) {
    if (!d.title.trim()) {
      alert("Title is required.");
      return;
    }
    if (d.id) {
      // update
      setState((prev) => ({
        books: prev.books.map((x) =>
          x.id === d.id
            ? { ...x, title: d.title, genre: d.genre, expectedPubDate: d.expectedPubDate, status: d.status, notes: d.notes }
            : x
        ),
      }));
    } else {
      const maxOrder = Math.max(0, ...books.map((b) => b.order ?? 0));
      const b: Book = {
        id: newId(),
        title: d.title,
        genre: d.genre,
        expectedPubDate: d.expectedPubDate,
        status: d.status,
        notes: d.notes,
        order: maxOrder + 1,
      };
      setState((prev) => ({ books: [...prev.books, b] }));
    }
    setEditing(null);
  }

  function removeBook(id: string) {
    if (!confirm("Delete this book?")) return;
    setState((prev) => ({ books: prev.books.filter((b) => b.id !== id) }));
  }

  /* ------------------------------- DnD order ------------------------------ */

  const [dragId, setDragId] = useState<string | null>(null);

  function onDragStart(e: React.DragEvent<HTMLLIElement>, id: string) {
    setDragId(id);
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
  }
  function onDragOver(e: React.DragEvent<HTMLLIElement>) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }
  function onDrop(e: React.DragEvent<HTMLLIElement>, targetId: string) {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData("text/plain") || dragId;
    if (!sourceId || sourceId === targetId) return;

    const arr = [...books];
    const from = arr.findIndex((b) => b.id === sourceId);
    const to = arr.findIndex((b) => b.id === targetId);
    if (from < 0 || to < 0) return;

    const [moved] = arr.splice(from, 1);
    arr.splice(to, 0, moved);
    const re = arr.map((b, i) => ({ ...b, order: i + 1 }));
    setState({ books: re });
    setDragId(null);
  }

  /* ----------------------------- Import / Export ----------------------------- */

  function exportJSON() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${storageKey}.books.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importJSON() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const next = normalize(JSON.parse(text), initial);
        setState(next);
      } catch {
        alert("Invalid JSON.");
      }
    };
    input.click();
  }

  // CSV helpers
  const csvEscape = (val: unknown) => {
    const v = String(val ?? "");
    return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };

  function exportCSV() {
    const headers = ["title", "genre", "expectedPubDate", "status", "notes", "order"];
    const rows = [headers.join(",")];

    for (const b of books) {
      rows.push(
        [
          b.title,
          b.genre ?? "",
          b.expectedPubDate ?? "",
          b.status ?? "Idea",
          (b.notes ?? "").replace(/\r?\n/g, " "),
          String(b.order ?? "")
        ].map(csvEscape).join(",")
      );
    }

    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${storageKey}-books.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function parseCsvLine(line: string): string[] {
    const out: string[] = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQ) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQ = false;
        } else {
          cur += ch;
        }
      } else {
        if (ch === ",") {
          out.push(cur);
          cur = "";
        } else if (ch === '"') {
          inQ = true;
        } else {
          cur += ch;
        }
      }
    }
    out.push(cur);
    return out;
  }

  function importCSV(mode: "append" | "replace") {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,text/csv";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length === 0) return;

      const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
      const idx = (name: string) => headers.findIndex((h) => h === name.toLowerCase());

      const out: Book[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const get = (name: string) => {
          const j = idx(name);
          return j >= 0 ? cols[j] : "";
        };
        out.push({
          id: newId(),
          title: get("title") || `Untitled ${i}`,
          genre: get("genre") || "",
          expectedPubDate: get("expectedpubdate") || get("expected_pub_date") || "",
          status: sanitizeStatus(get("status")),
          notes: get("notes") || "",
          order: Number(get("order")) || i,
        });
      }

      setState((prev) => ({
        books: mode === "append" ? [...prev.books, ...out] : out,
      }));
    };
    input.click();
  }

  function downloadSampleCSV() {
    const headers = "title,genre,expectedPubDate,status,notes,order\n";
    const sample  = "Salt & Keys: Twelve Words,Noir Thriller,2025-11-01,Drafting,,1\n";
    const blob = new Blob([headers + sample], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${storageKey}-books.sample.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  /* -------------------------------- Colors ------------------------------- */

  function rowColor(s?: BookStatus) {
    // subtle tint + readable text
    switch (s) {
      case "Idea":
        return "border-sky-700 bg-sky-950/40 text-slate-200";
      case "Planning":
        return "border-indigo-700 bg-indigo-950/40 text-slate-200";
      case "Drafting":
        return "border-emerald-700 bg-emerald-950/40 text-slate-200";
      case "Editing":
        return "border-amber-700 bg-amber-950/40 text-slate-200";
      case "Marketing":
        return "border-fuchsia-700 bg-fuchsia-950/40 text-slate-200";
      case "Complete":
        return "border-slate-600 bg-slate-900/50 text-slate-200";
      default:
        return "border-slate-700 bg-slate-900/50 text-slate-200";
    }
  }

  /* -------------------------------- Icons -------------------------------- */

  const IconEdit = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="fill-current">
      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm14.71-9.04a1.003 1.003 0 0 0 0-1.42l-1.5-1.5a1.003 1.003 0 0 0-1.42 0l-1.34 1.34 3.75 3.75 1.51-1.17z"/>
    </svg>
  );
  const IconTrash = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="fill-current">
      <path d="M9 3h6a1 1 0 0 1 1 1v1h4v2H4V5h4V4a1 1 0 0 1 1-1zm9 6v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9h12z"/>
    </svg>
  );

  /* ------------------------------ Editor UI ------------------------------ */

  function Editor() {
    const d = editing!;
    const set = (patch: Partial<Draft>) => setEditing((prev) => prev ? { ...prev, ...patch } : prev);

    return (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        {/* backdrop */}
        <div className="absolute inset-0 bg-black/50" onClick={() => setEditing(null)} />
        {/* card */}
        <form
          onSubmit={(e) => { e.preventDefault(); saveDraft(d); }}
          className="relative z-10 w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900/90 p-4 shadow-xl backdrop-blur"
        >
          <div className="mb-3 text-sm font-semibold text-slate-100">
            {d.id ? "Edit Book" : "Add Book"}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs text-slate-300">
              Title
              <input
                autoFocus
                value={d.title}
                onChange={(e) => set({ title: e.target.value })}
                className={inputSmall}
                placeholder="Book title"
                required
              />
            </label>
            <label className="text-xs text-slate-300">
              Genre
              <input
                value={d.genre}
                onChange={(e) => set({ genre: e.target.value })}
                className={inputSmall}
                placeholder="e.g. Noir Thriller"
              />
            </label>
            <label className="text-xs text-slate-300">
              Expected Date
              <input
                value={d.expectedPubDate}
                onChange={(e) => set({ expectedPubDate: e.target.value })}
                className={inputSmall}
                placeholder="YYYY-MM-DD or free text"
              />
            </label>
            <label className="text-xs text-slate-300">
              Status
              <select
                value={d.status}
                onChange={(e) => set({ status: e.target.value as BookStatus })}
                className={inputSmall}
              >
                <option value="Idea">Idea</option>
                <option value="Planning">Planning</option>
                <option value="Drafting">Drafting</option>
                <option value="Editing">Editing</option>
                <option value="Marketing">Marketing</option>
                <option value="Complete">Complete</option>
              </select>
            </label>
            <label className="col-span-full text-xs text-slate-300">
              Notes
              <textarea
                value={d.notes}
                onChange={(e) => set({ notes: e.target.value })}
                className={`${inputSmall} h-24 resize-y`}
                placeholder="Optional notes"
              />
            </label>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className={btn}>
              Cancel
            </button>
            <button type="submit" className={btn}>
              Save
            </button>
          </div>
        </form>
      </div>
    );
  }

  /* ---------------------------------- UI --------------------------------- */

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search…"
          className={input}
        />
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
          className={input}
        >
          <option value="order">Sort: Manual (Order)</option>
          <option value="status">Sort: Status</option>
          <option value="date">Sort: Expected Date</option>
        </select>

        <div className="ml-auto flex flex-wrap gap-2">
          <button onClick={() => setView(view === "compact" ? "detailed" : "compact")} className={btn}>
            View: {view === "compact" ? "Compact" : "Detailed"}
          </button>
          <button onClick={addBook} className={btn}>+ Add</button>
          <button onClick={exportJSON} className={btn}>Export JSON</button>
          <button onClick={exportCSV} className={btn}>Export CSV</button>
          <button onClick={importJSON} className={btn}>Import JSON</button>
          <button onClick={() => importCSV("append")} className={btn}>Import CSV (Append)</button>
          <button onClick={() => importCSV("replace")} className={btn}>Import CSV (Replace)</button>
          <button onClick={downloadSampleCSV} className={btn}>Sample CSV</button>
        </div>
      </div>

      {/* View Modes */}
      {view === "compact" ? (
        /* -------- Compact one-line list -------- */
        <ol className="divide-y divide-slate-800 rounded-xl border border-slate-700 bg-slate-900/40">
          {filtered.map((b) => (
            <li
              key={b.id}
              draggable
              onDragStart={(e) => onDragStart(e, b.id)}
              onDragOver={onDragOver}
              onDrop={(e) => onDrop(e, b.id)}
              title={b.notes ? b.notes : ""} // native tooltip for notes
              className={`flex items-center gap-3 px-3 py-2 ${rowColor(b.status)} hover:border-slate-500`}
            >
              {/* Title (ellipsis) */}
              <div className="min-w-0 flex-1 overflow-hidden text-sm">
                <span className="block truncate font-medium text-slate-100">{b.title}</span>
              </div>

              {/* Genre */}
              <div className="hidden sm:block w-40 truncate text-xs text-slate-300">{b.genre || "—"}</div>

              {/* Date */}
              <div className="w-28 text-right text-xs text-slate-300">{b.expectedPubDate || "—"}</div>

              {/* Actions */}
              <div className="flex items-center gap-2 pl-1">
                <button
                  onClick={() => startEdit(b)}
                  aria-label={`Edit ${b.title}`}
                  className="rounded-md border border-slate-600 p-1 text-slate-200 hover:border-slate-400"
                  title="Edit"
                >
                  <IconEdit />
                </button>
                <button
                  onClick={() => removeBook(b.id)}
                  aria-label={`Delete ${b.title}`}
                  className="rounded-md border border-rose-700 p-1 text-rose-200 hover:border-rose-500"
                  title="Delete"
                >
                  <IconTrash />
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        /* -------- Detailed card list -------- */
        <ol className="space-y-2">
          {filtered.map((b) => (
            <li
              key={b.id}
              draggable
              onDragStart={(e) => onDragStart(e, b.id)}
              onDragOver={onDragOver}
              onDrop={(e) => onDrop(e, b.id)}
              className={`rounded-xl border p-3 shadow-sm ${rowColor(b.status)} hover:border-slate-500`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-100">{b.title}</div>
                  <div className="text-xs text-slate-300">{b.genre || "—"}</div>
                </div>
                <div className="text-right text-xs text-slate-300">
                  <div>{b.expectedPubDate || "—"}</div>
                  <div>{b.status}</div>
                </div>
              </div>

              {b.notes ? <p className="mt-2 text-xs text-slate-300">{b.notes}</p> : null}

              <div className="mt-2 flex gap-2 text-xs">
                <button onClick={() => startEdit(b)} className="rounded-md border border-slate-600 px-2 py-0.5 text-slate-200 hover:border-slate-400">
                  Edit
                </button>
                <button onClick={() => removeBook(b.id)} className="rounded-md border border-rose-700 px-2 py-0.5 text-rose-200 hover:border-rose-500">
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {/* Modal */}
      {editing && <Editor />}
    </div>
  );
}
