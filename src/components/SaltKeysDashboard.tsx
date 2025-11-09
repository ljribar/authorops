"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { usePersistentState } from "@/lib/usePersistentState"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { onCommand } from "@/lib/uibus"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

type ChapterStatus = "Outline" | "Drafting" | "Revising" | "Final" | "Done"
const STATUSES: ChapterStatus[] = ["Outline", "Drafting", "Revising", "Final", "Done"]

type Chapter = {
  id: string
  index: number // chapter number (1-based visible)
  title: string
  status: ChapterStatus
  words?: number
  note?: string
  done?: boolean
  // any extra fields in JSON should be preserved by state updates
}

type SortKey = "index" | "title" | "status" | "words"

type State = {
  density: "compact" | "detailed"
  search: string
  sortKey: SortKey
  sortDir: "asc" | "desc"
  chapters: Chapter[]
}

function sid() { return Math.random().toString(36).slice(2, 9) }

function download(filename: string, text: string, mime = "application/json") {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

// Default CSV shape (override with props if you need your exact legacy columns)
function defaultToCSV(items: Chapter[]) {
  const header = ["id","index","title","status","words","note","done"].join(",")
  const lines = items.map(c =>
    [c.id, c.index, c.title, c.status, c.words ?? "", (c.note ?? "").replaceAll("\n"," "), c.done ? "1":"0"]
      .map(v => `"${String(v).replaceAll('"','""')}"`).join(",")
  )
  return [header, ...lines].join("\n")
}
function defaultFromCSV(text: string): Chapter[] {
  const rows = text.trim().split(/\r?\n/)
  if (rows.length <= 1) return []
  const header = rows[0].split(",").map(h => h.replace(/(^"|"$)/g,""))
  const pos = (k: string) => header.findIndex(h => h.trim().toLowerCase() === k)
  const iId=pos("id"), iIdx=pos("index"), iTitle=pos("title"), iStatus=pos("status"), iWords=pos("words"), iNote=pos("note"), iDone=pos("done")

  return rows.slice(1).map(r => {
    const cols: string[] = []
    let cur="", inQ=false
    for (let i=0;i<r.length;i++){
      const ch=r[i]
      if (ch==='"' && r[i+1]==='"'){cur+='"'; i++; continue}
      if (ch==='"'){inQ=!inQ; continue}
      if (ch==="," && !inQ){cols.push(cur); cur=""; continue}
      cur+=ch
    }
    cols.push(cur)
    const g = (i:number) => (i>=0? cols[i] ?? "" : "")
    const idx = Number(g(iIdx)) || 0
    const st = (g(iStatus) as ChapterStatus) || "Outline"
    const wd = Number(g(iWords)) || undefined
    const d = g(iDone).trim() === "1"
    return {
      id: g(iId) || sid(),
      index: idx,
      title: g(iTitle),
      status: STATUSES.includes(st) ? st : "Outline",
      words: wd,
      note: g(iNote) || undefined,
      done: d,
    } as Chapter
  }).filter(c => c.title)
}

export default function SaltKeysDashboard({
  storageKey,
  title = "Salt & Keys",
  toCSV = defaultToCSV,
  fromCSV = defaultFromCSV,
}: {
  storageKey: string
  title?: string
  toCSV?: (items: Chapter[]) => string
  fromCSV?: (text: string) => Chapter[]
}) {
  const [state, setState] = usePersistentState<State>(storageKey, {
    density: "compact",
    search: "",
    sortKey: "index",
    sortDir: "asc",
    chapters: [],
  })

  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const off1 = onCommand("openSearch", () => searchRef.current?.focus())
    const off2 = onCommand("newItem", () => openNew())
    const off3 = onCommand("toggleView", () =>
      setState(s => ({ ...s, density: s.density === "compact" ? "detailed" : "compact" }))
    )
    return () => { off1(); off2(); off3() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // editor
  const [editing, setEditing] = useState<Chapter | null>(null)
  function openNew() {
    const nextIndex = (state.chapters.at(-1)?.index ?? 0) + 1
    setEditing({ id: sid(), index: nextIndex, title: "", status: "Outline", words: undefined, note: "", done: false })
  }
  function openEdit(ch: Chapter) { setEditing({ ...ch }) }
  function saveEdit() {
    if (!editing) return
    setState(s => {
      const exists = s.chapters.some(c => c.id === editing.id)
      const chapters = exists ? s.chapters.map(c => (c.id === editing.id ? editing : c)) : [...s.chapters, editing]
      return { ...s, chapters }
    })
    setEditing(null)
    toast.success("Saved chapter")
  }
  function remove(id: string) {
    setState(s => ({ ...s, chapters: s.chapters.filter(c => c.id !== id) }))
    toast.success("Removed")
  }

  // sort/filter
  const filtered = useMemo(() => {
    const q = state.search.trim().toLowerCase()
    let arr = state.chapters
    if (q) {
      arr = arr.filter(c => [String(c.index), c.title, c.status, c.words, c.note]
        .some(v => String(v ?? "").toLowerCase().includes(q)))
    }
    const dir = state.sortDir === "asc" ? 1 : -1
    return arr.slice().sort((a,b) => {
      const k = state.sortKey
      const av = k === "index" ? a.index : k === "words" ? (a.words ?? 0) : String((a as any)[k] ?? "").toLowerCase()
      const bv = k === "index" ? b.index : k === "words" ? (b.words ?? 0) : String((b as any)[k] ?? "").toLowerCase()
      if (av < bv) return -1 * dir
      if (av > bv) return 1 * dir
      return 0
    })
  }, [state])

  function sortBy(k: SortKey) {
    setState(s => ({
      ...s,
      sortKey: k,
      sortDir: s.sortKey === k ? (s.sortDir === "asc" ? "desc" : "asc") : "asc",
    }))
  }

  // import/export
  function exportJSON() {
    download(`${title.toLowerCase().replace(/\s+/g,"-")}-chapters.json`, JSON.stringify(state.chapters, null, 2))
  }
  function exportCSV() {
    download(`${title.toLowerCase().replace(/\s+/g,"-")}-chapters.csv`, toCSV(state.chapters), "text/csv")
  }
  function sampleCSV() {
    const demo: Chapter[] = [
      { id: sid(), index: 1, title: "Twelve Words", status: "Drafting", words: 1850, note: "Max & Tina cold open", done: false },
      { id: sid(), index: 2, title: "Hardware Wallet", status: "Outline", words: 0, note: "Zarik-o offer", done: false },
    ]
    download("salt-keys.sample.csv", toCSV(demo), "text/csv")
  }
  function importJSON(evt: React.ChangeEvent<HTMLInputElement>) {
    const f = evt.target.files?.[0]; if (!f) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const arr = JSON.parse(String(reader.result)) as Chapter[]
        setState(s => ({ ...s, chapters: arr }))
        toast.success("Imported JSON")
      } catch {
        toast.error("Invalid JSON")
      }
    }
    reader.readAsText(f)
    evt.target.value = ""
  }
  function importCSV(evt: React.ChangeEvent<HTMLInputElement>) {
    const f = evt.target.files?.[0]; if (!f) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const arr = fromCSV(String(reader.result))
        setState(s => ({ ...s, chapters: arr }))
        toast.success("Imported CSV")
      } catch {
        toast.error("Invalid CSV")
      }
    }
    reader.readAsText(f)
    evt.target.value = ""
  }

  const totals = useMemo(() => {
    const words = state.chapters.reduce((n, c) => n + (c.words ?? 0), 0)
    const done = state.chapters.filter(c => c.status === "Done" || c.done).length
    return { words, done, count: state.chapters.length }
  }, [state.chapters])

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{title} — Chapters</CardTitle>
        <TooltipProvider>
        <div className="flex items-center gap-2">
          <div className="text-xs text-muted-foreground mr-2">
            {totals.done}/{totals.count} done · {totals.words.toLocaleString()} words
          </div>

          <Input
            ref={searchRef}
            value={state.search}
            onChange={e => setState(s => ({ ...s, search: e.target.value }))}
            placeholder="Search chapters… (/)"
            className="w-64"
          />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" onClick={() =>
                setState(s => ({ ...s, density: s.density === "compact" ? "detailed" : "compact" }))
              }>
                {state.density === "compact" ? "Compact" : "Detailed"}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle density (v)</TooltipContent>
          </Tooltip>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary">Import/Export</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <label className="cursor-pointer">
                <input type="file" accept="application/json" className="hidden" onChange={importJSON}/>
                <span className="block px-2 py-1.5">Import JSON…</span>
              </label>
              <label className="cursor-pointer">
                <input type="file" accept=".csv,text/csv" className="hidden" onChange={importCSV}/>
                <span className="block px-2 py-1.5">Import CSV…</span>
              </label>
              <DropdownMenuSeparator/>
              <DropdownMenuItem onClick={exportJSON}>Export JSON</DropdownMenuItem>
              <DropdownMenuItem onClick={exportCSV}>Export CSV</DropdownMenuItem>
              <DropdownMenuSeparator/>
              <DropdownMenuItem onClick={sampleCSV}>Download Sample CSV</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button onClick={() => openNew()} title="New (n)">New</Button>
        </div>
        </TooltipProvider>
      </CardHeader>

      <CardContent className={cn(state.density === "compact" ? "p-4" : "p-6")}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14 cursor-pointer" onClick={() => sortBy("index")}>#</TableHead>
                <TableHead className="cursor-pointer" onClick={() => sortBy("title")}>Title</TableHead>
                <TableHead className="w-44 cursor-pointer" onClick={() => sortBy("status")}>Status</TableHead>
                <TableHead className="w-24 cursor-pointer" onClick={() => sortBy("words")}>Words</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(ch => (
                <TableRow key={ch.id}>
                  <TableCell>{ch.index}</TableCell>
                  <TableCell>
                    <div className="font-medium">{ch.title}</div>
                    {state.density === "detailed" && ch.note ? (
                      <div className="text-xs text-muted-foreground line-clamp-2">{ch.note}</div>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Select value={ch.status} onValueChange={(v: ChapterStatus) =>
                      setState(s => ({ ...s, chapters: s.chapters.map(c => c.id === ch.id ? { ...c, status: v } : c) }))
                    }>
                      <SelectTrigger><SelectValue placeholder="Status"/></SelectTrigger>
                      <SelectContent>
                        {STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      value={ch.words ?? ""}
                      onChange={e => {
                        const n = e.target.value === "" ? undefined : Number(e.target.value)
                        setState(s => ({ ...s, chapters: s.chapters.map(c => c.id === ch.id ? { ...c, words: n } : c) }))
                      }}
                      className="w-24"
                    />
                  </TableCell>
                  <TableCell className="space-x-2">
                    <Button size="sm" variant="outline" onClick={() => openEdit(ch)}>Edit</Button>
                    <Button size="sm" variant="destructive" onClick={() => remove(ch.id)}>Delete</Button>
                  </TableCell>
                </TableRow>
              ))}
              {!filtered.length && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-10">
                    No chapters. Click <span className="font-medium">New</span> or import CSV/JSON.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      <Dialog open={!!editing} onOpenChange={o => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing && state.chapters.some(c => c.id === editing.id) ? "Edit Chapter" : "New Chapter"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  value={editing.index}
                  onChange={e => setEditing({ ...editing, index: Number(e.target.value) || 0 })}
                  placeholder="Chapter #"
                />
                <Select value={editing.status} onValueChange={(v: ChapterStatus) => setEditing({ ...editing, status: v })}>
                  <SelectTrigger><SelectValue placeholder="Status"/></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Input
                value={editing.title}
                onChange={e => setEditing({ ...editing, title: e.target.value })}
                placeholder="Title"
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="number"
                  value={editing.words ?? ""}
                  onChange={e => setEditing({ ...editing, words: e.target.value === "" ? undefined : Number(e.target.value) })}
                  placeholder="Words"
                />
                <Input
                  value={editing.note ?? ""}
                  onChange={e => setEditing({ ...editing, note: e.target.value })}
                  placeholder="Note"
                />
              </div>
            </div>
          )}
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEdit} disabled={!editing?.title?.trim() || !editing?.index}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
