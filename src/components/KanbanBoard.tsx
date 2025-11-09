"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { usePersistentState } from "@/lib/usePersistentState"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { onCommand } from "@/lib/uibus"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

type Task = {
  id: string
  title: string
  note?: string
  tags?: string[] // simple string tags
}

type ColumnKey = "todo" | "doing" | "done"
const COLS: { key: ColumnKey; label: string }[] = [
  { key: "todo", label: "To-do" },
  { key: "doing", label: "Doing" },
  { key: "done", label: "Done" },
]

type BoardState = {
  density: "compact" | "detailed"
  search: string
  tag: string // single string filter for simplicity
  columns: Record<ColumnKey, Task[]>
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

export default function KanbanBoard({
  storageKey,
  boardTitle = "Kanban Board",
}: {
  storageKey: string
  boardTitle?: string
}) {
  const [state, setState] = usePersistentState<BoardState>(storageKey, {
    density: "compact",
    search: "",
    tag: "",
    columns: { todo: [], doing: [], done: [] },
  })

  // hotkeys integration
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

  // new/edit dialog
  const [editing, setEditing] = useState<{ col: ColumnKey; task: Task } | null>(null)
  function openNew(col: ColumnKey = "todo") {
    setEditing({ col, task: { id: sid(), title: "", note: "", tags: [] } })
  }
  function openEdit(col: ColumnKey, t: Task) {
    setEditing({ col, task: { ...t } })
  }
  function saveEdit() {
    if (!editing) return
    const { col, task } = editing
    setState(s => {
      const next = structuredClone(s)
      const list = next.columns[col]
      const i = list.findIndex(x => x.id === task.id)
      if (i >= 0) list[i] = task
      else list.unshift(task)
      return next
    })
    setEditing(null)
    toast.success("Saved")
  }
  function remove(col: ColumnKey, id: string) {
    setState(s => {
      const next = structuredClone(s)
      next.columns[col] = next.columns[col].filter(t => t.id !== id)
      return next
    })
    toast.success("Deleted")
  }

  // drag and drop
  function onDragStart(col: ColumnKey, index: number, e: React.DragEvent) {
    e.dataTransfer.setData("text/plain", JSON.stringify({ col, index }))
    e.dataTransfer.effectAllowed = "move"
  }
  function onDrop(targetCol: ColumnKey, targetIndex: number, e: React.DragEvent) {
    e.preventDefault()
    const data = JSON.parse(e.dataTransfer.getData("text/plain")) as { col: ColumnKey; index: number }
    setState(s => {
      const next = structuredClone(s)
      const fromList = next.columns[data.col]
      const [moved] = fromList.splice(data.index, 1)
      const toList = next.columns[targetCol]
      // clamp target index
      const idx = Math.max(0, Math.min(targetIndex, toList.length))
      toList.splice(idx, 0, moved)
      return next
    })
  }
  function allowDrop(e: React.DragEvent) { e.preventDefault() }

  // filter
  const filteredCols = useMemo(() => {
    const q = state.search.trim().toLowerCase()
    const tag = state.tag.trim().toLowerCase()
    const filter = (t: Task) => {
      const inQ =
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.note ?? "").toLowerCase().includes(q) ||
        (t.tags ?? []).some(z => z.toLowerCase().includes(q))
      const inTag = !tag || (t.tags ?? []).some(z => z.toLowerCase().includes(tag))
      return inQ && inTag
    }
    return {
      todo: state.columns.todo.filter(filter),
      doing: state.columns.doing.filter(filter),
      done: state.columns.done.filter(filter),
    }
  }, [state])

  // import/export JSON
  function exportJSON() {
    download("kanban.json", JSON.stringify(state.columns, null, 2))
  }
  function importJSON(evt: React.ChangeEvent<HTMLInputElement>) {
    const f = evt.target.files?.[0]; if (!f) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result)) as Record<ColumnKey, Task[]>
        setState(s => ({ ...s, columns: obj }))
        toast.success("Imported JSON")
      } catch {
        toast.error("Invalid JSON")
      }
    }
    reader.readAsText(f)
    evt.target.value = ""
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{boardTitle}</CardTitle>
        <TooltipProvider>
        <div className="flex items-center gap-2">
          <Input
            ref={searchRef}
            value={state.search}
            onChange={e => setState(s => ({ ...s, search: e.target.value }))}
            placeholder="Search… (/)"
            className="w-56"
          />
          <Input
            value={state.tag}
            onChange={e => setState(s => ({ ...s, tag: e.target.value }))}
            placeholder="Tag filter"
            className="w-40"
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" onClick={() =>
                setState(s => ({ ...s, density: s.density === "compact" ? "detailed" : "compact" }))
              }> {state.density === "compact" ? "Compact" : "Detailed"} </Button>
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
              <DropdownMenuItem onClick={exportJSON}>Export JSON</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button onClick={() => openNew()} title="New (n)">New</Button>
        </div>
        </TooltipProvider>
      </CardHeader>

      <CardContent className={cn(state.density === "compact" ? "p-4" : "p-6")}>
        <div className="grid md:grid-cols-3 gap-4">
          {COLS.map(({ key, label }) => (
            <div key={key} className="rounded-lg border overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 bg-secondary">
                <div className="text-sm font-semibold">{label}</div>
                <Button size="sm" variant="outline" onClick={() => openNew(key)}>Add</Button>
              </div>

              <div className="p-3 min-h-[220px]" onDragOver={allowDrop} onDrop={e => onDrop(key, filteredCols[key].length, e)}>
                {filteredCols[key].map((t, idx) => (
                  <div
                    key={t.id}
                    draggable
                    onDragStart={(e) => onDragStart(key, idx, e)}
                    onDragOver={allowDrop}
                    onDrop={(e) => onDrop(key, idx, e)}
                    className="mb-3 last:mb-0 rounded-md border p-3 bg-card cursor-grab active:cursor-grabbing"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-medium">{t.title}</div>
                        {state.density === "detailed" && t.note ? (
                          <div className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">{t.note}</div>
                        ) : null}
                        {t.tags?.length ? (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {t.tags.map(tag => (
                              <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground">{tag}</span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <div className="shrink-0 space-x-2">
                        <Button size="sm" variant="outline" onClick={() => openEdit(key, t)}>Edit</Button>
                        <Button size="sm" variant="destructive" onClick={() => remove(key, t.id)}>Del</Button>
                      </div>
                    </div>
                  </div>
                ))}
                {!filteredCols[key].length && (
                  <div className="text-center text-xs text-muted-foreground py-8">No cards</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>

      <Dialog open={!!editing} onOpenChange={o => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing && state.columns[editing.col].some(x => x.id === editing.task.id) ? "Edit Card" : "New Card"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="grid gap-3">
              <Input
                value={editing.task.title}
                onChange={e => setEditing({ ...editing, task: { ...editing.task, title: e.target.value } })}
                placeholder="Title"
              />
              <Input
                value={editing.task.note ?? ""}
                onChange={e => setEditing({ ...editing, task: { ...editing.task, note: e.target.value } })}
                placeholder="Note"
              />
              <Input
                value={(editing.task.tags ?? []).join(", ")}
                onChange={e =>
                  setEditing({
                    ...editing,
                    task: { ...editing.task, tags: e.target.value.split(",").map(s => s.trim()).filter(Boolean) },
                  })
                }
                placeholder="Tags (comma-separated)"
              />
            </div>
          )}
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEdit} disabled={!editing?.task.title.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
