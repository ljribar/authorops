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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

type Todo = {
  id: string
  title: string
  due?: string // ISO (YYYY-MM-DD) or undefined
  priority: number // 1..10
}

type SortKey = "due" | "priority"
type State = {
  items: Todo[]
  search: string
  sortKey: SortKey
  sortDir: "asc" | "desc"
  density: "compact" | "detailed"
}

function sid() { return Math.random().toString(36).slice(2, 9) }

function fmtDate(d?: string) {
  if (!d) return "—"
  try { return new Date(d + "T00:00:00").toLocaleDateString() } catch { return d }
}

/** Color badge classes per priority:
 * 1–3 red, 4–7 amber, 8–10 blue
 */
function priorityBadgeClasses(p: number) {
  if (p <= 3) return "bg-red-500/10 text-red-300 border-red-500/30"
  if (p <= 7) return "bg-amber-500/10 text-amber-300 border-amber-500/30"
  return "bg-blue-500/10 text-blue-300 border-blue-500/30"
}

/** Overdue helper (treats due as local day, overdue if strictly before today) */
function isOverdue(due?: string) {
  if (!due) return false
  const d = new Date(due + "T00:00:00")
  if (isNaN(d.getTime())) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return d.getTime() < today.getTime()
}

/** True if due equals today (local date) */
function isDueToday(due?: string) {
  if (!due) return false
  const d = new Date(due + "T00:00:00")
  if (isNaN(d.getTime())) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return d.getTime() === today.getTime()
}

/** True if due is within the next 48 hours (local dates, midnight-based) */
function isDueSoon(due?: string) {
  if (!due) return false
  const d = new Date(due + "T00:00:00")
  if (isNaN(d.getTime())) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (d.getTime() <= today.getTime()) return false // not future
  const diff = d.getTime() - today.getTime()
  return diff <= 2 * 24 * 60 * 60 * 1000 // ≤ 48 hours
}


export default function PriorityTodoList({
  storageKey,
  listTitle = "Prioritized To-Do",
}: {
  storageKey: string // e.g. "ao::todo::<id>::state"
  listTitle?: string
}) {
  const [state, setState] = usePersistentState<State>(storageKey, {
    items: [],
    search: "",
    sortKey: "priority",
    sortDir: "desc",
    density: "compact",
  })

  // Hotkeys integration
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const off1 = onCommand("search.open", () => searchRef.current?.focus())
    const off2 = onCommand("tile.new", () => openEditor())
    const off3 = onCommand("toggleView", () =>
      setState(s => ({ ...s, density: s.density === "compact" ? "detailed" : "compact" }))
    )
    return () => { off1(); off2(); off3() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Editor dialog
  const [editing, setEditing] = useState<Todo | null>(null)
  function openEditor(todo?: Todo) {
    setEditing(todo ?? { id: sid(), title: "", due: undefined, priority: 5 })
  }
  function saveEditor() {
    if (!editing || !editing.title.trim()) return
    setState(s => {
      const exists = s.items.some(i => i.id === editing.id)
      const items = exists ? s.items.map(i => (i.id === editing.id ? editing : i)) : [editing, ...s.items]
      return { ...s, items }
    })
    setEditing(null)
    toast.success("Saved")
  }
  function remove(id: string) {
    setState(s => ({ ...s, items: s.items.filter(i => i.id !== id) }))
    toast.success("Deleted")
  }

  function setSortKey(k: SortKey) {
    setState(s => ({
      ...s,
      sortKey: k,
      sortDir: s.sortKey === k ? (s.sortDir === "asc" ? "desc" : "asc") : (k === "priority" ? "desc" : "asc"),
    }))
  }

  const filtered = useMemo(() => {
    const q = state.search.trim().toLowerCase()
    let arr = state.items
    if (q) {
      arr = arr.filter(t =>
        [t.title, t.due, String(t.priority)].some(v => (v ?? "").toLowerCase().includes(q))
      )
    }
    const dir = state.sortDir === "asc" ? 1 : -1
    return arr.slice().sort((a, b) => {
      if (state.sortKey === "priority") {
        if (a.priority < b.priority) return -1 * dir
        if (a.priority > b.priority) return 1 * dir
        return a.title.localeCompare(b.title)
      } else { // due
        const av = a.due ? Date.parse(a.due + "T00:00:00") : Infinity
        const bv = b.due ? Date.parse(b.due + "T00:00:00") : Infinity
        if (av < bv) return -1 * dir
        if (av > bv) return 1 * dir
        if (a.priority > b.priority) return -1
        if (a.priority < b.priority) return 1
        return a.title.localeCompare(b.title)
      }
    })
  }, [state.items, state.search, state.sortKey, state.sortDir])

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{listTitle}</CardTitle>
        <TooltipProvider delayDuration={200}>
        <div className="flex items-center gap-2">
          <Input
            ref={searchRef}
            value={state.search}
            onChange={e => setState(s => ({ ...s, search: e.target.value }))}
            placeholder="Search… (/)"
            className="w-60"
          />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary">
                Sort: {state.sortKey === "priority" ? "Priority" : "Due"} ({state.sortDir})
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setSortKey("priority")}>Priority</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortKey("due")}>Due date</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setState(s => ({ ...s, sortDir: s.sortDir === "asc" ? "desc" : "asc" }))}>
                Toggle direction
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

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

          <Button onClick={() => openEditor()} title="New (n)">New</Button>
        </div>
        </TooltipProvider>
      </CardHeader>

      <CardContent className={cn(state.density === "compact" ? "p-4" : "p-6")}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead className="w-40 cursor-pointer" onClick={() => setSortKey("due")}>Due</TableHead>
                <TableHead className="w-44 cursor-pointer" onClick={() => setSortKey("priority")}>Priority</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(t => {
                const overdue = isOverdue(t.due)
                const dueToday = isDueToday(t.due)
                const dueSoon = !overdue && !dueToday && isDueSoon(t.due)

                return (
                  <TableRow
                    key={t.id}
                    className={cn(
                      overdue && "ring-1 ring-red-500/40 bg-red-500/5"
                    )}
                  >
                    <TableCell>
                      <div className="font-medium">{t.title}</div>
                      {state.density === "detailed" && t.due ? (
                        <div className={cn(    
                            "text-xs mt-1",
                            overdue ? "text-red-300" : dueToday ? "text-amber-300" : dueSoon ? "text-purple-300" : "text-muted-foreground"
                            )}
                        >
                            Due {fmtDate(t.due)}
                            {overdue ? " · Overdue" : dueToday ? " · Today" : dueSoon ? " · Soon" : ""}
                        </div>
                      ) : null}
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className={cn(
                        overdue ? "text-red-300" : dueToday ? "text-amber-300" : dueSoon ? "text-purple-300" : undefined
                        )}>
                        {fmtDate(t.due)}
                        </span>
                        {overdue && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded border bg-red-500/10 text-red-300 border-red-500/30">
                            Overdue
                        </span>
                        )}
                        {!overdue && dueToday && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded border bg-amber-500/10 text-amber-300 border-amber-500/30">
                            Today
                        </span>
                        )}
                        {!overdue && !dueToday && dueSoon && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded border bg-purple-500/10 text-purple-300 border-purple-500/30">
                            Soon
                        </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-xs font-medium min-w-[2rem]",
                            priorityBadgeClasses(t.priority)
                          )}
                          title={`Priority ${t.priority}`}
                        >
                          {t.priority}
                        </span>
                        <Select
                          value={String(t.priority)}
                          onValueChange={(v) => setState(s => ({
                            ...s,
                            items: s.items.map(i => i.id === t.id ? { ...i, priority: Number(v) } : i),
                          }))}
                        >
                          <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: 10 }, (_, i) => i + 1).map(n =>
                              <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                    </TableCell>

                    <TableCell className="space-x-2">
                      <Button size="sm" variant="outline" onClick={() => openEditor(t)}>Edit</Button>
                      <Button size="sm" variant="destructive" onClick={() => remove(t.id)}>Delete</Button>
                    </TableCell>
                  </TableRow>
                )
              })}

              {!filtered.length && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-10">
                    No to-dos yet. Click <span className="font-medium">New</span>.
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
            <DialogTitle>{editing && state.items.some(x => x.id === editing.id) ? "Edit To-Do" : "New To-Do"}</DialogTitle>
          </DialogHeader>

          {editing && (
            <div className="grid gap-3">
              <Input
                autoFocus
                value={editing.title}
                onChange={e => setEditing({ ...editing, title: e.target.value })}
                placeholder="Title"
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="date"
                  value={editing.due ?? ""}
                  onChange={e => setEditing({ ...editing, due: e.target.value || undefined })}
                  placeholder="Due date"
                />
                <Select
                  value={String(editing.priority)}
                  onValueChange={(v) => setEditing({ ...editing, priority: Number(v) })}
                >
                  <SelectTrigger><SelectValue placeholder="Priority"/></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map(n =>
                      <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEditor} disabled={!editing?.title.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
