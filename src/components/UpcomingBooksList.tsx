"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { usePersistentState } from "@/lib/usePersistentState"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { uibus } from "@/lib/uibus"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type Status = "Planned" | "Drafting" | "Editing" | "Design" | "Launched" | "Paused"
type Book = {
  id: string
  title: string
  genre?: string
  date?: string // ISO or free text
  status: Status
  note?: string
}

type SortKey = "title" | "genre" | "date" | "status"

type StateShape = {
  items: Book[]
  search: string
  sortKey: SortKey
  sortDir: "asc" | "desc"
  density: "compact" | "detailed"
}

const STATUS: Status[] = ["Planned", "Drafting", "Editing", "Design", "Launched", "Paused"]

function safeId() {
  return Math.random().toString(36).slice(2, 9)
}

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

function toCSV(items: Book[]) {
  const header = ["id", "title", "genre", "date", "status", "note"].join(",")
  const lines = items.map(b =>
    [b.id, b.title, b.genre ?? "", b.date ?? "", b.status, (b.note ?? "").replaceAll("\n", " ")].map(v =>
      `"${String(v).replaceAll('"', '""')}"`
    ).join(",")
  )
  return [header, ...lines].join("\n")
}

function fromCSV(text: string): Book[] {
  // Simple CSV parser tolerant to quotes/commas — good enough for our schema
  const rows = text.trim().split(/\r?\n/)
  if (rows.length <= 1) return []
  const header = rows[0].split(",").map(h => h.replace(/(^"|"$)/g, ""))
  const idx = (k: string) => header.findIndex(h => h.trim().toLowerCase() === k)
  const idI = idx("id"), titleI = idx("title"), genreI = idx("genre"), dateI = idx("date"), statusI = idx("status"), noteI = idx("note")

  return rows.slice(1).map(r => {
    // naive split respecting quotes
    const cols: string[] = []
    let cur = "", inQ = false
    for (let i = 0; i < r.length; i++) {
      const ch = r[i]
      if (ch === '"' && r[i + 1] === '"') { cur += '"'; i++; continue }
      if (ch === '"') { inQ = !inQ; continue }
      if (ch === "," && !inQ) { cols.push(cur); cur = ""; continue }
      cur += ch
    }
    cols.push(cur)
    const val = (i: number) => (i >= 0 ? cols[i] ?? "" : "")
    const status = (val(statusI) as Status) || "Planned"
    return {
      id: val(idI) || safeId(),
      title: val(titleI),
      genre: val(genreI) || undefined,
      date: val(dateI) || undefined,
      status: STATUS.includes(status) ? status : "Planned",
      note: val(noteI) || undefined,
    } as Book
  }).filter(b => b.title)
}

export default function UpcomingBooksList({
  storageKey,
  initialItems = [],
  listTitle = "Upcoming Books",
}: {
  storageKey: string // e.g. "ao::upcoming::state"
  initialItems?: Book[]
  listTitle?: string
}) {
  const [state, setState] = usePersistentState<StateShape>(storageKey, {
    items: initialItems,
    search: "",
    sortKey: "title",
    sortDir: "asc",
    density: "compact",
  })

  // keyboard hooks via UiBus
  useEffect(() => {
    const off = uibus.on("command", ({ id }) => {
      if (id === "search.open") {
        searchRef.current?.focus()
      }
      if (id === "upcoming.new" || id === "list.new" || id === "tile.new") {
        // your existing “add new book” handler
        onAddNew() // <- whatever function creates a new item
      }
      if (id === "toggleView") {
        setState(s => ({ ...s, density: s.density === "compact" ? "detailed" : "compact" }))
        toast.success(`Density: ${state.density === "compact" ? "detailed" : "compact"}`)
      }
    })

    return off
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [editing, setEditing] = useState<Book | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  function openEditor(book?: Book) {
    setEditing(book ?? { id: safeId(), title: "", genre: "", date: "", status: "Planned", note: "" })
  }
  function saveEditing() {
    if (!editing) return
    setState(s => {
      const exists = s.items.some(b => b.id === editing.id)
      const items = exists ? s.items.map(b => (b.id === editing.id ? editing : b)) : [editing, ...s.items]
      return { ...s, items }
    })
    toast.success("Saved book")
    setEditing(null)
  }
  function remove(id: string) {
    setState(s => ({ ...s, items: s.items.filter(b => b.id !== id) }))
    toast.success("Removed")
  }
  function update(id: string, patch: Partial<Book>) {
    setState(s => ({ ...s, items: s.items.map(b => (b.id === id ? { ...b, ...patch } : b)) }))
  }
  function setSearch(v: string) {
    setState(s => ({ ...s, search: v }))
  }
  function toggleDensity() {
    setState(s => ({ ...s, density: s.density === "compact" ? "detailed" : "compact" }))
  }
  function sortBy(k: SortKey) {
    setState(s => ({
      ...s,
      sortKey: k,
      sortDir: s.sortKey === k ? (s.sortDir === "asc" ? "desc" : "asc") : "asc",
    }))
  }
  function onDragStart(index: number) { setDragIndex(index) }
  function onDragOver(e: React.DragEvent) { e.preventDefault() }
  function onDrop(index: number) {
    if (dragIndex === null || dragIndex === index) return
    setState(s => {
      const items = s.items.slice()
      const [moved] = items.splice(dragIndex, 1)
      items.splice(index, 0, moved)
      return { ...s, items }
    })
    setDragIndex(null)
  }

  const filtered = useMemo(() => {
    const q = state.search.trim().toLowerCase()
    let arr = state.items
    if (q) {
      arr = arr.filter(b =>
        [b.title, b.genre, b.date, b.status, b.note].some(v => (v ?? "").toLowerCase().includes(q))
      )
    }
    const dir = state.sortDir === "asc" ? 1 : -1
    arr = arr.slice().sort((a, b) => {
      const k = state.sortKey
      const av = (a[k] ?? "").toString().toLowerCase()
      const bv = (b[k] ?? "").toString().toLowerCase()
      return av < bv ? -1 * dir : av > bv ? 1 * dir : 0
    })
    return arr
  }, [state.items, state.search, state.sortKey, state.sortDir])

  function exportJSON() {
    download("upcoming-books.json", JSON.stringify(state.items, null, 2))
  }
  function exportCSV() {
    download("upcoming-books.csv", toCSV(state.items), "text/csv")
  }
  function sampleCSV() {
    const sample: Book[] = [
      { id: safeId(), title: "Salt & Keys: Twelve Words", genre: "Thriller", date: "2026-01-15", status: "Drafting", note: "Desert chase" },
      { id: safeId(), title: "Calm After the Storm", genre: "Nonfiction", date: "2025-02-05", status: "Design", note: "Post-election feelings" },
    ]
    download("upcoming-books.sample.csv", toCSV(sample), "text/csv")
  }
  function importJSON(evt: React.ChangeEvent<HTMLInputElement>) {
    const file = evt.target.files?.[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result)) as Book[]
        setState(s => ({ ...s, items: obj }))
        toast.success("Imported JSON")
      } catch {
        toast.error("Invalid JSON")
      }
    }
    reader.readAsText(file)
    evt.target.value = ""
  }
  function importCSV(evt: React.ChangeEvent<HTMLInputElement>) {
    const file = evt.target.files?.[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const items = fromCSV(String(reader.result))
        setState(s => ({ ...s, items }))
        toast.success("Imported CSV")
      } catch {
        toast.error("Invalid CSV")
      }
    }
    reader.readAsText(file)
    evt.target.value = ""
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{listTitle}</CardTitle>
        <TooltipProvider>
        <div className="flex items-center gap-2">
          <Input
            ref={searchRef}
            value={state.search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search… (/)"
            className="w-56"
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" onClick={toggleDensity} title="Toggle density (v)">
                {state.density === "compact" ? "Compact" : "Detailed"}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Toggle density (v)</TooltipContent>
          </Tooltip>

          <Button onClick={() => openEditor()} className="ml-1" title="New (n)">New</Button>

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
        </div>
        </TooltipProvider>
      </CardHeader>

      <CardContent className={cn(state.density === "compact" ? "p-4" : "p-6")}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-6"></TableHead>
                <TableHead className="cursor-pointer" onClick={() => sortBy("title")}>Title</TableHead>
                <TableHead className="cursor-pointer" onClick={() => sortBy("genre")}>Genre</TableHead>
                <TableHead className="cursor-pointer" onClick={() => sortBy("date")}>Date</TableHead>
                <TableHead className="cursor-pointer" onClick={() => sortBy("status")}>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((b, i) => (
                <TableRow key={b.id}
                  draggable
                  onDragStart={() => onDragStart(i)}
                  onDragOver={onDragOver}
                  onDrop={() => onDrop(i)}
                  className="select-none"
                >
                  <TableCell className="text-muted-foreground cursor-grab">⋮⋮</TableCell>
                  <TableCell>
                    <div className="font-medium">{b.title}</div>
                    {state.density === "detailed" && b.note ? (
                      <div className="text-sm text-muted-foreground line-clamp-2">{b.note}</div>
                    ) : null}
                  </TableCell>
                  <TableCell>{b.genre ?? "—"}</TableCell>
                  <TableCell>{b.date ?? "—"}</TableCell>
                  <TableCell>
                    <Select value={b.status} onValueChange={(v: Status) => update(b.id, { status: v })}>
                      <SelectTrigger className="w-[140px]">
                        <SelectValue placeholder="Status"/>
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="space-x-2">
                    <Button size="sm" variant="outline" onClick={() => openEditor(b)}>Edit</Button>
                    <Button size="sm" variant="destructive" onClick={() => remove(b.id)}>Delete</Button>
                  </TableCell>
                </TableRow>
              ))}
              {!filtered.length && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-10">
                    No items. Click <span className="font-medium">New</span> or import CSV/JSON.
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
            <DialogTitle>{editing && state.items.some(x => x.id === editing.id) ? "Edit Book" : "New Book"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="grid gap-3">
              <Input value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} placeholder="Title"/>
              <div className="grid grid-cols-2 gap-3">
                <Input value={editing.genre ?? ""} onChange={e => setEditing({ ...editing, genre: e.target.value })} placeholder="Genre"/>
                <Input value={editing.date ?? ""} onChange={e => setEditing({ ...editing, date: e.target.value })} placeholder="Date (YYYY-MM or free text)"/>
              </div>
              <Select value={editing.status} onValueChange={(v: Status) => setEditing({ ...editing, status: v })}>
                <SelectTrigger><SelectValue placeholder="Status"/></SelectTrigger>
                <SelectContent>
                  {STATUS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input value={editing.note ?? ""} onChange={e => setEditing({ ...editing, note: e.target.value })} placeholder="Note"/>
            </div>
          )}
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEditing} disabled={!editing?.title?.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
