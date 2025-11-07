"use client";

import React, { useEffect, useMemo, useState } from "react";

/** ---------- Types ---------- */
export type KanbanColumn = {
  key: string;
  title: string;
  wipLimit?: number;
};

export type KanbanTask = {
  id: string;
  title: string;
  description?: string;
  columnKey: string;
  tags?: string[];
  dueDate?: string; // YYYY-MM-DD
  createdAt?: string;
  updatedAt?: string;
};

export type KanbanState = {
  columns: KanbanColumn[];
  tasks: KanbanTask[];
};

export default function KanbanBoard({
  storageKey,
  initial,
}: {
  storageKey: string; // e.g. "marketing-pipeline"
  initial: KanbanState;
}) {
  /** ---------- Helpers ---------- */
  const btn =
    "rounded-md border border-slate-700 bg-slate-900/40 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-500 hover:bg-slate-900";
  const input =
    "rounded-lg border border-slate-700 bg-slate-900/40 px-3 py-1.5 text-sm text-slate-200 placeholder-slate-400";

  const readLocal = (): KanbanState | null => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as KanbanState) : null;
    } catch {
      return null;
    }
  };

  const writeLocal = (v: KanbanState) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(v));
    } catch {}
  };

  const newId = () =>
    globalThis.crypto?.randomUUID?.() ??
    `t_${Math.random().toString(36).slice(2, 10)}`;

  /** ---------- State ---------- */
  const [data, setData] = useState<KanbanState>(() => {
    const saved = readLocal();
    // basic normalize
    if (saved?.columns && saved?.tasks) return saved;
    return initial;
  });

  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string>("");

  useEffect(() => {
    writeLocal(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  /** ---------- Derived ---------- */
  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const t of data.tasks) (t.tags ?? []).forEach((x) => s.add(x));
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [data.tasks]);

  /** ---------- CRUD ---------- */
  function addTask(columnKey: string) {
    const title = prompt("Task title?");
    if (!title) return;
    const description = prompt("Description (optional)?") ?? "";
    const tags = prompt("Tags (comma-separated, optional)?")
      ?.split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const t: KanbanTask = {
      id: newId(),
      title,
      description,
      columnKey,
      tags,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, tasks: [...prev.tasks, t] }));
  }

  function editTask(t: KanbanTask) {
    const title = prompt("Edit title", t.title) ?? t.title;
    const description = prompt("Edit description", t.description ?? "") ?? "";
    const tags = prompt(
      "Edit tags (comma-separated)",
      (t.tags ?? []).join(", ")
    )
      ?.split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const dueDate = prompt("Due date (YYYY-MM-DD)", t.dueDate ?? "") ?? t.dueDate;
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((x) =>
        x.id === t.id
          ? {
              ...x,
              title,
              description,
              tags,
              dueDate: dueDate || undefined,
              updatedAt: new Date().toISOString(),
            }
          : x
      ),
    }));
  }

  function removeTask(id: string) {
    if (!confirm("Delete this task?")) return;
    setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
  }

  /** ---------- DnD ---------- */
  const [dragInfo, setDragInfo] = useState<{ id: string; from: string } | null>(
    null
  );

  function onDragStart(
    e: React.DragEvent<HTMLLIElement>,
    taskId: string,
    fromCol: string
  ) {
    setDragInfo({ id: taskId, from: fromCol });
    e.dataTransfer.setData("text/plain", taskId);
    e.dataTransfer.effectAllowed = "move";
  }

  function onDragOver(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }

  function onDrop(e: React.DragEvent<HTMLElement>, toCol: string) {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/plain") || dragInfo?.id;
    if (!taskId) return;
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, columnKey: toCol, updatedAt: new Date().toISOString() } : t
      ),
    }));
    setDragInfo(null);
  }

  /** ---------- Import / Export ---------- */
  function exportJSON() {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${storageKey}.kanban.json`;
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
        const next = JSON.parse(text) as KanbanState;
        if (!Array.isArray(next?.columns) || !Array.isArray(next?.tasks)) {
          alert("Invalid Kanban JSON.");
          return;
        }
        setData(next);
      } catch {
        alert("Invalid JSON file.");
      }
    };
    input.click();
  }

  function resetBoard() {
    if (!confirm("Reset board to initial state?")) return;
    setData(initial);
  }

  /** ---------- Filters ---------- */
  const visibleTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tag = selectedTag.trim().toLowerCase();
    return data.tasks.filter((t) => {
      const inQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q);
      const inTag = !tag || (t.tags ?? []).some((x) => x.toLowerCase() === tag);
      return inQuery && inTag;
    });
  }, [data.tasks, query, selectedTag]);

  /** ---------- UI ---------- */
  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search…"
          className={input}
        />
        <select
          value={selectedTag}
          onChange={(e) => setSelectedTag(e.target.value)}
          className={input}
        >
          <option value="">All tags</option>
          {allTags.map((t) => (
            <option key={t} value={t}>
              #{t}
            </option>
          ))}
        </select>

        <div className="ml-auto flex flex-wrap gap-2">
          <button onClick={exportJSON} className={btn}>
            Export JSON
          </button>
          <button onClick={importJSON} className={btn}>
            Import JSON
          </button>
          <button onClick={resetBoard} className={btn}>
            Reset board
          </button>
        </div>
      </div>

      {/* Columns */}
      <div className="grid gap-3 md:grid-cols-3">
        {data.columns.map((col) => {
          const colTasks = visibleTasks.filter((t) => t.columnKey === col.key);
          const overLimit =
            col.wipLimit && colTasks.length > Number(col.wipLimit);

          return (
            <section
              key={col.key}
              onDragOver={onDragOver}
              onDrop={(e) => onDrop(e, col.key)}
              className={`rounded-xl border border-slate-700 bg-slate-900/40 p-3 ${
                overLimit ? "ring-2 ring-rose-500" : ""
              }`}
            >
              <header className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-100">
                  {col.title}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    ({colTasks.length}
                    {col.wipLimit ? `/${col.wipLimit}` : ""})
                  </span>
                </h3>
                <button onClick={() => addTask(col.key)} className={btn}>
                  + Add
                </button>
              </header>

              <ol className="min-h-[120px] space-y-2">
                {colTasks.map((t) => (
                  <li
                    key={t.id}
                    draggable
                    onDragStart={(e) => onDragStart(e, t.id, col.key)}
                    className="cursor-grab rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-slate-200 shadow-sm active:cursor-grabbing"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium text-slate-100">{t.title}</div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => editTask(t)}
                          className="text-xs text-slate-300 underline hover:text-slate-100"
                        >
                          edit
                        </button>
                        <button
                          onClick={() => removeTask(t.id)}
                          className="text-xs text-rose-300 underline hover:text-rose-200"
                        >
                          del
                        </button>
                      </div>
                    </div>
                    {t.description ? (
                      <p className="mt-1 text-xs text-slate-300">
                        {t.description}
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {(t.tags ?? []).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-slate-600 px-2 py-0.5 text-[11px] text-slate-200"
                        >
                          #{tag}
                        </span>
                      ))}
                      {t.dueDate ? (
                        <span className="rounded-md border border-slate-600 px-2 py-0.5 text-[11px] text-slate-200">
                          ⏰ {t.dueDate}
                        </span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
}
