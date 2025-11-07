"use client";

import React, { useEffect, useMemo, useState } from "react";

// ---- Types ----
export type Chapter = {
  id?: string;
  num: number;
  title: string;
  status: "idea" | "planning" | "drafting" | "editing" | "proof" | "complete";
  targetWords: number;
  actualWords: number;
  notes?: string;
  pos?: number;
  createdAt?: string;
  updatedAt?: string;
};

export type Meta = {
  bookTitle: string;
  dailyGoal?: number;
  startDate?: string; // ISO
  deadline?: string;  // ISO
};

export type SaltKeysInitial = {
  meta: Meta;
  chapters: Chapter[];
};

type Props = {
  storageKey: string;       // unique per book, e.g. "saltkeys-chapters-sk1"
  initial: SaltKeysInitial; // seed used on first load or reset
};

// ---- Helpers ----
type UnknownJson = any;

function normalize(v: UnknownJson, fallback: SaltKeysInitial): SaltKeysInitial {
  const meta: Meta = {
    bookTitle: v?.meta?.bookTitle ?? fallback.meta.bookTitle ?? "Untitled",
    dailyGoal: v?.meta?.dailyGoal ?? fallback.meta.dailyGoal,
    startDate: v?.meta?.startDate ?? fallback.meta.startDate,
    deadline: v?.meta?.deadline ?? fallback.meta.deadline,
  };
  const chapters: Chapter[] = Array.isArray(v?.chapters)
    ? v.chapters.map((c: any, i: number) => ({
        id: c?.id ?? `c_${i + 1}`,
        num: Number.isFinite(+c?.num) ? Number(c.num) : i + 1,
        title: String(c?.title ?? `Chapter ${i + 1}`),
        status: sanitizeStatus(c?.status),
        targetWords: Number.isFinite(+c?.targetWords) ? Number(c.targetWords) : 1500,
        actualWords: Number.isFinite(+c?.actualWords) ? Number(c.actualWords) : 0,
        notes: typeof c?.notes === "string" ? c.notes : "",
        pos: Number.isFinite(+c?.pos) ? Number(c.pos) : i + 1,
        createdAt: c?.createdAt ?? new Date().toISOString(),
        updatedAt: c?.updatedAt ?? new Date().toISOString(),
      }))
    : [];
  return { meta, chapters };
}

function readLocal<T = unknown>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch { return null; }
}

function writeLocal<T>(key: string, value: T) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

function newId() {
  return (globalThis.crypto?.randomUUID?.() ?? `c_${Math.random().toString(36).slice(2, 10)}`);
}

function sanitizeStatus(x: any): Chapter["status"] {
  const s = String(x ?? "planning").toLowerCase();
  if (["idea","planning","drafting","editing","proof","complete"].includes(s)) return s as Chapter["status"];
  return "planning";
}

// Tiny CSV parser (quoted fields & commas)
function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') { inQ = false; }
      else { cur += ch; }
    } else {
      if (ch === ",") { out.push(cur); cur = ""; }
      else if (ch === '"') { inQ = true; }
      else { cur += ch; }
    }
  }
  out.push(cur);
  return out;
}

// ---- Component ----
export default function SaltKeysDashboard({ storageKey, initial }: Props) {
  const [data, setData] = useState<SaltKeysInitial>(() =>
    normalize(readLocal(storageKey) ?? initial, initial)
  );

  useEffect(() => {
    writeLocal(storageKey, normalize(data, initial));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, storageKey]);

  const totalWords = useMemo(
    () => (data.chapters ?? []).reduce((sum, c) => sum + (c?.actualWords || 0), 0),
    [data.chapters]
  );

  // ---- Actions ----
  function addChapter() {
    const nextNum = (data.chapters?.length ?? 0) + 1;
    const ch: Chapter = {
      id: newId(),
      num: nextNum,
      title: `Chapter ${nextNum}`,
      status: "planning",
      targetWords: 1500,
      actualWords: 0,
      pos: nextNum,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, chapters: [ ...(prev.chapters ?? []), ch ] }));
  }

  function updateChapter(id: string, patch: Partial<Chapter>) {
    setData((prev) => ({
      ...prev,
      chapters: (prev.chapters ?? []).map((c) =>
        (c.id ?? String(c.num)) === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
      ),
    }));
  }

  function removeChapter(id: string) {
    if (!confirm("Delete this chapter?")) return;
    setData((prev) => ({
      ...prev,
      chapters: (prev.chapters ?? []).filter((c) => (c.id ?? String(c.num)) !== id),
    }));
  }

  function resetToSeed() {
    setData(normalize(initial, initial));
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify(normalize(data, initial), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${storageKey}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---- Importers ----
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
        setData(next);
      } catch {
        alert("Invalid JSON file for chapters.");
      }
    };
    input.click();
  }

  function downloadSampleCSV() {
    const headers = "num,title,status,targetWords,actualWords,notes\n";
    const sample  = "1,Chapter 1,planning,1500,0,\n";
    const blob = new Blob([headers + sample], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${storageKey}-chapters.sample.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importCSV(mode: "append" | "replace") {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,text/csv";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
      if (lines.length === 0) return;

      const headers = parseCsvLine(lines[0]).map(h => h.trim().toLowerCase());
      const idx = (name: string) => headers.findIndex(h => h === name.toLowerCase());

      const out: Chapter[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const get = (name: string) => {
          const j = idx(name);
          return j >= 0 ? cols[j] : "";
        };
        const num = Number(get("num")) || (i);
        out.push({
          id: newId(),
          num,
          title: get("title") || `Chapter ${num}`,
          status: sanitizeStatus(get("status")),
          targetWords: Number(get("targetWords")) || 1500,
          actualWords: Number(get("actualWords")) || 0,
          notes: get("notes") || "",
          pos: num,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }

      setData(prev => ({
        ...prev,
        chapters: mode === "append" ? [ ...(prev.chapters ?? []), ...out ] : out
      }));
    };
    input.click();
  }

  const btn = "rounded-lg border border-slate-700 bg-slate-900/40 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-500 hover:bg-slate-900";

  // ---- UI ----
  return (
    <div className="space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-slate-100">{data.meta.bookTitle}</div>
          <div className="text-xs text-slate-400">
            Total words: {totalWords.toLocaleString()} {data.meta.dailyGoal ? `• Daily goal ${data.meta.dailyGoal}` : ""}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={addChapter} className={btn}>+ Add chapter</button>
          <button onClick={exportJSON} className={btn}>Export JSON</button>
          <button onClick={importJSON} className={btn}>Import JSON</button>
          <button onClick={() => importCSV("append")} className={btn}>Import CSV (Append)</button>
          <button onClick={() => importCSV("replace")} className={btn}>Import CSV (Replace)</button>
          <button onClick={downloadSampleCSV} className={btn}>Sample CSV</button>
          <button onClick={resetToSeed} className={btn} title="Replace current data with the initial seed for this tile">
            Reset to seed
          </button>
        </div>
      </header>

      <table className="w-full text-sm">
        <thead className="text-left text-slate-300">
          <tr>
            <th className="py-1 pr-2 w-[44px]">#</th>
            <th className="py-1 pr-2">Title</th>
            <th className="py-1 pr-2 w-[140px]">Status</th>
            <th className="py-1 pr-2 w-[96px]">Target</th>
            <th className="py-1 pr-2 w-[96px]">Actual</th>
            <th className="py-1 pr-2 w-[72px]"></th>
          </tr>
        </thead>
        <tbody>
          {(data.chapters ?? []).map((c) => {
            const id = c.id ?? String(c.num);
            return (
              <tr key={id} className="border-t border-slate-800">
                <td className="py-1 pr-2 text-slate-300">{c.num}</td>
                <td className="py-1 pr-2">
                  <input
                    className="w-full rounded border border-slate-800 bg-slate-950 px-2 py-1 text-slate-200"
                    value={c.title}
                    onChange={(e) => updateChapter(id, { title: e.target.value })}
                  />
                </td>
                <td className="py-1 pr-2">
                  <select
                    value={c.status}
                    onChange={(e) => updateChapter(id, { status: e.target.value as Chapter["status"] })}
                    className="w-full rounded border border-slate-800 bg-slate-950 px-2 py-1 text-slate-200"
                  >
                    <option value="idea">idea</option>
                    <option value="planning">planning</option>
                    <option value="drafting">drafting</option>
                    <option value="editing">editing</option>
                    <option value="proof">proof</option>
                    <option value="complete">complete</option>
                  </select>
                </td>
                <td className="py-1 pr-2">
                  <input
                    type="number"
                    className="w-full rounded border border-slate-800 bg-slate-950 px-2 py-1 text-slate-200"
                    value={c.targetWords}
                    onChange={(e) => updateChapter(id, { targetWords: Number(e.target.value || 0) })}
                  />
                </td>
                <td className="py-1 pr-2">
                  <input
                    type="number"
                    className="w-full rounded border border-slate-800 bg-slate-950 px-2 py-1 text-slate-200"
                    value={c.actualWords}
                    onChange={(e) => updateChapter(id, { actualWords: Number(e.target.value || 0) })}
                  />
                </td>
                <td className="py-1 pr-2 text-right">
                  <button
                    onClick={() => removeChapter(id)}
                    className="rounded-md border border-rose-800 px-2 py-1 text-xs text-rose-300 hover:border-rose-600"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
