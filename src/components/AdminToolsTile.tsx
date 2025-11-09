"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import manifest from "@/data/dashboards.json"

// shadcn/ui
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption } from "@/components/ui/table"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

// ----------------------- helpers (shared) -----------------------

const AO_PREFIX = "ao::"

type Tile = {
  id: string
  title: string
  component: string
  storageKey: string
  seq?: number
}

function nowIso() { return new Date().toISOString() }

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function listAoKeys(prefix = AO_PREFIX) {
  if (typeof window === "undefined") return [] as string[]
  return Object.keys(localStorage).filter(k => k.startsWith(prefix))
}

function getNamespace(key: string, prefix = AO_PREFIX) {
  return (key.match(/^ao::([^:]+)::/)?.[1] ?? (key.replace(/^ao::/, "").split("::")[0] || "meta"))
}

function collectAoKeys(prefix = AO_PREFIX) {
  if (typeof window === "undefined") return { keys: {}, count: 0 }
  const out: Record<string, unknown> = {}
  const all = listAoKeys(prefix)
  for (const k of all) {
    const raw = localStorage.getItem(k)
    if (raw == null) continue
    try {
      out[k] = JSON.parse(raw)
    } catch {
      out[k] = { _type: "string", _raw: raw }
    }
  }
  return { keys: out, count: Object.keys(out).length }
}

function clearAllAo(prefix = AO_PREFIX) {
  const keys = listAoKeys(prefix)
  for (const k of keys) localStorage.removeItem(k)
  return keys.length
}

function clearAoNamespace(ns: string, prefix = AO_PREFIX) {
  const keys = listAoKeys(prefix).filter(k => getNamespace(k, prefix) === ns)
  for (const k of keys) localStorage.removeItem(k)
  return { removed: keys.length, keys }
}

function sortBySeqKeepOrder(list: Tile[]) {
  return [...list]
    .map((t, i) => ({ t, i }))
    .sort((a, b) => {
      const sa = a.t.seq ?? Infinity
      const sb = b.t.seq ?? Infinity
      return sa - sb || a.i - b.i || a.t.title.localeCompare(b.t.title)
    })
    .map(x => x.t)
}

// ----------------------- backup types -----------------------

type BackupShape = {
  schema: "authorops.backup"
  version: 1
  createdAt: string
  origin?: string
  app?: { name: string; version?: string }
  dashboards?: unknown
  keys: Record<string, unknown>
}

function validateBackup(obj: any): obj is BackupShape {
  return obj && obj.schema === "authorops.backup" && obj.version === 1 && obj.keys && typeof obj.keys === "object"
}

type AoStats = {
  totalKeys: number
  groups: Array<{ ns: string; count: number; keys: string[] }>
}
function computeAoStats(prefix = AO_PREFIX): AoStats {
  const keys = listAoKeys(prefix)
  const groupsMap = new Map<string, string[]>()
  for (const k of keys) {
    const ns = getNamespace(k, prefix)
    if (!groupsMap.has(ns)) groupsMap.set(ns, [])
    groupsMap.get(ns)!.push(k)
  }
  const groups = [...groupsMap.entries()]
    .map(([ns, ks]) => ({ ns, count: ks.length, keys: ks }))
    .sort((a, b) => b.count - a.count || a.ns.localeCompare(b.ns))
  return { totalKeys: keys.length, groups }
}

// ----------------------- themes (lightweight) -----------------------

type ThemeId = "ocean" | "forest" | "rose" | "violet" | "amber" | "cobalt" | "jade" | "copper" | "autumn" | "spring"

const THEME_SWATCH: Record<ThemeId, { primary: string; accent: string }> = {
  ocean:  { primary: "#06b6d4", accent: "#0ea5e9" },
  forest: { primary: "#22c55e", accent: "#10b981" },
  rose:   { primary: "#f43f5e", accent: "#fb7185" },
  violet: { primary: "#8b5cf6", accent: "#a78bfa" },
  amber:  { primary: "#f59e0b", accent: "#fb923c" },
  cobalt: { primary: "#2563eb", accent: "#0ea5e9" },
  jade:   { primary: "#10b981", accent: "#14b8a6" },
  copper: { primary: "#f97316", accent: "#f59e0b" },
  autumn: { primary: "#fb923c", accent: "#f59e0b" },
  spring: { primary: "#22c55e", accent: "#84cc16" },
}

const THEME_LIST: ThemeId[] = ["ocean","forest","rose","violet","amber","cobalt","jade","copper","autumn","spring"]

function applyTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id
  try { localStorage.setItem("ao::ui::theme", id) } catch {}
  toast.success(`Theme: ${id}`)
}

// ----------------------- Admin Tile -----------------------

export default function AdminToolsTile({
  storageKey = "ao::admin::state"
}: { storageKey?: string }) {
  const [tab, setTab] = useState<"reorder"|"backup"|"themes"|"newtile"|"newbook">("reorder")

  // persist last tab
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const st = JSON.parse(raw)
        if (st?.tab) setTab(st.tab)
      }
    } catch {}
  }, [storageKey])
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify({ tab })) } catch {}
  }, [tab, storageKey])

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle>Admin</CardTitle>
      </CardHeader>

      <CardContent>
        <Tabs value={tab} onValueChange={(v) => setTab(v as any)} className="w-full">
          <TabsList className="grid grid-cols-5 w-full mb-4">
            <TabsTrigger value="reorder">Reorder</TabsTrigger>
            <TabsTrigger value="backup">Backup</TabsTrigger>
            <TabsTrigger value="themes">Themes</TabsTrigger>
            <TabsTrigger value="newtile">New Tile</TabsTrigger>
            <TabsTrigger value="newbook">New Book</TabsTrigger>
          </TabsList>

          <TabsContent value="reorder" className="mt-0"><ReorderPanel /></TabsContent>
          <TabsContent value="backup" className="mt-0"><BackupPanel /></TabsContent>
          <TabsContent value="themes" className="mt-0"><ThemesPanel /></TabsContent>
          <TabsContent value="newtile" className="mt-0"><NewTilePanel /></TabsContent>
          <TabsContent value="newbook" className="mt-0"><NewBookPanel /></TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}

// ----------------------- Reorder Panel -----------------------

function ReorderPanel() {
  const [rows, setRows] = useState<Tile[]>(() => sortBySeqKeepOrder(manifest as Tile[]))
  const [dirty, setDirty] = useState(false)
  const dragFrom = useRef<number | null>(null)

  useEffect(() => { setRows(sortBySeqKeepOrder(manifest as Tile[])) }, [])

  const nextSeqSuggestion = useMemo(() => {
    const max = rows.reduce((m, t) => Math.max(m, t.seq ?? 0), 0)
    return (max || 0) + 10
  }, [rows])

  function onDragStart(idx: number, ev: React.DragEvent) {
    dragFrom.current = idx
    ev.dataTransfer.effectAllowed = "move"
  }
  function onDragOver(idx: number, ev: React.DragEvent) { ev.preventDefault(); ev.dataTransfer.dropEffect = "move" }
  function onDrop(idx: number, ev: React.DragEvent) {
    ev.preventDefault()
    const from = dragFrom.current; dragFrom.current = null
    if (from == null || from === idx) return
    setRows(prev => {
      const list = [...prev]
      const [moved] = list.splice(from, 1)
      list.splice(idx, 0, moved)
      setDirty(true)
      return list
    })
  }
  function move(idx: number, delta: number) {
    setRows(prev => {
      const list = [...prev]
      const to = Math.max(0, Math.min(list.length - 1, idx + delta))
      if (to === idx) return prev
      const [moved] = list.splice(idx, 1)
      list.splice(to, 0, moved)
      setDirty(true)
      return list
    })
  }
  function applyOrderToSeq() {
    setRows(prev => prev.map((t, i) => ({ ...t, seq: (i + 1) * 10 })))
    setDirty(true)
    toast.success("Applied visual order → seq (10s)")
  }
  function setSeqAt(idx: number, value: number | "") {
    setRows(prev => {
      const list = [...prev]
      const v = value === "" ? undefined : Number(value)
      list[idx] = { ...list[idx], seq: v }
      setDirty(true)
      return sortBySeqKeepOrder(list)
    })
  }
  function onDownload() {
    downloadJson("dashboards.json", rows)
    setDirty(false)
    toast.success("Downloaded updated dashboards.json")
  }
  function onCopy() {
    navigator.clipboard.writeText(JSON.stringify(rows, null, 2))
      .then(() => toast.success("Copied dashboards.json to clipboard"))
      .catch(() => toast.error("Copy failed"))
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="text-sm text-muted-foreground">
            Drag rows or tweak <code>seq</code>. Tiles render by ascending <code>seq</code>, then original order.
          </div>
          <Button variant="outline" onClick={applyOrderToSeq}>Apply order → seq</Button>
          {dirty ? <Badge variant="secondary">unsaved</Badge> : <Badge variant="outline">clean</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={onCopy}>Copy JSON</Button>
          <Button onClick={onDownload}>Download dashboards.json</Button>
        </div>
      </div>

      <div className="rounded-md border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[64px]">Move</TableHead>
              <TableHead className="w-[100px]">Seq</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Component</TableHead>
              <TableHead>Id</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((t, i) => (
              <TableRow key={t.id}
                        draggable
                        onDragStart={(e)=>onDragStart(i,e)}
                        onDragOver={(e)=>onDragOver(i,e)}
                        onDrop={(e)=>onDrop(i,e)}
                        className="cursor-move">
                <TableCell className="whitespace-nowrap">
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => move(i,-1)} aria-label="Move up">↑</Button>
                    <Button size="icon" variant="ghost" onClick={() => move(i,+1)} aria-label="Move down">↓</Button>
                  </div>
                </TableCell>
                <TableCell>
                  <Input inputMode="numeric" pattern="[0-9]*"
                    value={t.seq ?? ""} placeholder={String(nextSeqSuggestion)}
                    onChange={(e)=>{ const val=e.target.value.trim(); setSeqAt(i, val===""?"":Number(val)) }}/>
                </TableCell>
                <TableCell className="font-medium">{t.title}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{t.component}</TableCell>
                <TableCell className="text-xs">{t.id}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

// ----------------------- Backup Panel -----------------------

function BackupPanel() {
  const [includeDashboards, setIncludeDashboards] = useState(true)
  const [includeMeta, setIncludeMeta] = useState(true)
  const [clearBeforeRestore, setClearBeforeRestore] = useState(true)
  const [allowOverwrite, setAllowOverwrite] = useState(true)

  const [preview, setPreview] = useState<BackupShape | null>(null)
  const [restoreOpen, setRestoreOpen] = useState(false)

  const [stats, setStats] = useState<AoStats>({ totalKeys: 0, groups: [] })
  const [wipeOpen, setWipeOpen] = useState(false)
  const [confirmText, setConfirmText] = useState("")
  const [nsWipeOpen, setNsWipeOpen] = useState(false)
  const [nsTarget, setNsTarget] = useState<{ ns: string; count: number; sample: string[] } | null>(null)
  const [confirmNsText, setConfirmNsText] = useState("")

  useEffect(() => { refreshStats() }, [])
  function refreshStats(){ setStats(computeAoStats()) }

  function doExport() {
    const { keys } = collectAoKeys()
    const backup: BackupShape = {
      schema: "authorops.backup",
      version: 1,
      createdAt: nowIso(),
      origin: typeof window !== "undefined" ? window.location.origin : undefined,
      app: includeMeta ? { name: "AuthorOps", version: undefined } : undefined,
      dashboards: includeDashboards ? manifest : undefined,
      keys,
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, "-")
    const fname = `authorops-backup-${stamp}.json`
    downloadJson(fname, backup)
    toast.success(`Exported ${Object.keys(keys).length} keys`)
  }

  async function onPickFile(ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0]; if (!f) return
    try {
      const text = await f.text()
      const json = JSON.parse(text)
      if (!validateBackup(json)) { toast.error("Not a valid AuthorOps backup file."); return }
      setPreview(json); setRestoreOpen(true)
    } catch (e:any) { toast.error(e?.message ?? "Failed to read file") }
    finally { ev.target.value = "" }
  }

  function extractDashboards() {
    if (!preview?.dashboards) { toast.error("No dashboards snapshot in this backup."); return }
    downloadJson("dashboards.json", preview.dashboards); toast.success("Downloaded dashboards.json")
  }

  function restoreFromPreview() {
    if (!preview) return
    const backupKeys = Object.keys(preview.keys)
    if (!backupKeys.length) { toast.error("Backup has no saved keys."); return }

    let cleared = 0
    if (clearBeforeRestore) { cleared = clearAllAo() }

    let written = 0, skipped = 0
    for (const k of backupKeys) {
      const exists = localStorage.getItem(k) != null
      if (exists && !allowOverwrite) { skipped++; continue }
      const value = preview.keys[k]
      if (value && typeof value === "object" && (value as any)._type === "string" && "_raw" in (value as any)) {
        localStorage.setItem(k, String((value as any)._raw))
      } else {
        localStorage.setItem(k, JSON.stringify(value))
      }
      written++
    }
    setRestoreOpen(false); setPreview(null); refreshStats()
    toast.success(`Restore: ${written} written, ${skipped} skipped${cleared?` (cleared ${cleared})`:""}`)
  }

  // global wipe
  const confirmOk = confirmText.trim().toUpperCase() === "WIPE"
  function onWipeAll() {
    const removed = clearAllAo()
    setWipeOpen(false); setConfirmText(""); refreshStats()
    toast.success(`Removed ${removed} keys under ao::`)
  }

  // per-namespace wipe
  const confirmNsOk = confirmNsText.trim() === (nsTarget?.ns ?? "")
  function openNsWipe(ns: string, count: number, sample: string[]) {
    setNsTarget({ ns, count, sample }); setConfirmNsText(""); setNsWipeOpen(true)
  }
  function onWipeNamespace() {
    if (!nsTarget) return
    const { removed } = clearAoNamespace(nsTarget.ns)
    setNsWipeOpen(false); setConfirmNsText(""); setNsTarget(null); refreshStats()
    toast.success(`Removed ${removed} keys under ao::${nsTarget.ns}::`)
  }

  return (
    <div className="space-y-6">
      {/* Export */}
      <section className="space-y-3">
        <div className="rounded-md border p-3 text-sm flex items-center justify-between">
          <div>
            <div className="font-medium">Export</div>
            <div className="text-muted-foreground">{stats.totalKeys} keys under <code>ao::</code></div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center space-x-2">
              <Checkbox id="incdash" checked={includeDashboards} onCheckedChange={v => setIncludeDashboards(Boolean(v))} />
              <Label htmlFor="incdash">Include dashboards snapshot</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="incmeta" checked={includeMeta} onCheckedChange={v => setIncludeMeta(Boolean(v))} />
              <Label htmlFor="incmeta">Include app metadata</Label>
            </div>
            <Button onClick={doExport}>Export all → JSON</Button>
          </div>
        </div>
      </section>

      {/* Restore */}
      <section className="space-y-3">
        <div className="font-medium">Restore</div>
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center space-x-2">
            <Checkbox id="clearfirst" checked={clearBeforeRestore} onCheckedChange={v => setClearBeforeRestore(Boolean(v))} />
            <Label htmlFor="clearfirst">Clear all <code>ao::</code> keys first</Label>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox id="overwrite" checked={allowOverwrite} onCheckedChange={v => setAllowOverwrite(Boolean(v))} />
            <Label htmlFor="overwrite">Allow overwriting</Label>
          </div>
          <Input type="file" accept="application/json,.json" onChange={onPickFile} className="w-[320px]" />
        </div>

        <Dialog open={restoreOpen} onOpenChange={setRestoreOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Restore backup</DialogTitle></DialogHeader>
            {!preview ? (
              <div className="text-sm text-muted-foreground">No file selected.</div>
            ) : (
              <div className="space-y-3 text-sm">
                <div><span className="font-medium">Created:</span> {new Date(preview.createdAt).toLocaleString()}</div>
                {preview.origin ? <div><span className="font-medium">Origin:</span> {preview.origin}</div> : null}
                <div><span className="font-medium">Keys:</span> {Object.keys(preview.keys).length}</div>
                {preview.dashboards ? (
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Dashboards snapshot:</span>
                    <Button variant="outline" size="sm" onClick={extractDashboards}>Download dashboards.json</Button>
                  </div>
                ) : <div className="text-muted-foreground">No dashboards snapshot included.</div>}
                <div className="rounded-md border p-3">
                  <div className="font-medium mb-2">Options</div>
                  <div className="text-xs text-muted-foreground">
                    {clearBeforeRestore ? "Will clear all ao:: keys first." : "Will merge into existing keys."}{" "}
                    {allowOverwrite ? "Existing keys may be overwritten." : "Existing keys will be preserved."}
                  </div>
                </div>
              </div>
            )}
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setRestoreOpen(false)}>Cancel</Button>
              <Button onClick={restoreFromPreview} disabled={!preview}>Restore</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>

      {/* Stats + per-namespace wipe */}
      <section className="space-y-3">
        <div className="font-medium">Stats</div>
        <div className="rounded-md border">
          <Table>
            <TableCaption>Total: {stats.totalKeys} keys</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[180px]">Namespace</TableHead>
                <TableHead className="w-[100px] text-right">Count</TableHead>
                <TableHead>Example keys</TableHead>
                <TableHead className="w-[64px] text-right">Wipe</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.groups.map(g => (
                <TableRow key={g.ns}>
                  <TableCell className="font-medium">{g.ns}</TableCell>
                  <TableCell className="text-right">{g.count}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {g.keys.slice(0,3).join(", ")}
                    {g.keys.length>3?`, …(+${g.keys.length-3})`:""}
                  </TableCell>
                  <TableCell className="text-right">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button variant="ghost" size="icon"
                                  aria-label={`Wipe ${g.ns}`}
                                  onClick={()=>openNsWipe(g.ns, g.count, g.keys.slice(0,5))}>
                            <span aria-hidden>🗑</span>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="left">Wipe only “{g.ns}”</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </TableCell>
                </TableRow>
              ))}
              {stats.groups.length===0 && (
                <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">No keys found.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      {/* Danger Zone: wipe all */}
      <section className="space-y-3">
        <div className="font-medium text-red-300">Danger Zone</div>
        <div className="text-sm text-muted-foreground">Deletes ALL keys under <code>ao::</code> from this browser.</div>
        <Button variant="destructive" onClick={()=>setWipeOpen(true)}>Wipe all ao:: keys</Button>
        <AlertDialog open={wipeOpen} onOpenChange={setWipeOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirm wipe</AlertDialogTitle>
              <AlertDialogDescription>
                This will delete all <code>ao::</code> keys. Type <code>WIPE</code> to confirm.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Input placeholder="Type WIPE to confirm" value={confirmText} onChange={e=>setConfirmText(e.target.value)} />
            <AlertDialogFooter>
              <AlertDialogCancel onClick={()=>setConfirmText("")}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={confirmText.trim().toUpperCase()!=="WIPE"}
                className={cn("bg-red-600 text-white hover:bg-red-600/90")}
                onClick={onWipeAll}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Per-namespace confirm */}
        <AlertDialog open={nsWipeOpen} onOpenChange={setNsWipeOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Wipe “{nsTarget?.ns}”</AlertDialogTitle>
              <AlertDialogDescription>
                Delete <strong>{nsTarget?.count ?? 0}</strong> keys under <code>ao::{nsTarget?.ns}::…</code>.
                Type the namespace to confirm.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-2">
              <div className="text-xs text-muted-foreground">Examples: {nsTarget?.sample.join(", ") || "—"}</div>
              <Input placeholder={`Type ${nsTarget?.ns ?? ""}`} value={confirmNsText} onChange={e=>setConfirmNsText(e.target.value)} />
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={()=>setConfirmNsText("")}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={confirmNsText.trim() !== (nsTarget?.ns ?? "")}
                className={cn("bg-red-600 text-white hover:bg-red-600/90")}
                onClick={onWipeNamespace}>Delete namespace</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </div>
  )
}

// ----------------------- Themes Panel -----------------------

function ThemesPanel() {
  const [current, setCurrent] = useState<string | null>(null)

  useEffect(() => {
    const local = typeof window !== "undefined" ? localStorage.getItem("ao::ui::theme") : null
    const live = typeof document !== "undefined" ? document.documentElement.dataset.theme : null
    setCurrent(local || live || null)
  }, [])

  function onApply(id: ThemeId) {
    applyTheme(id)
    setCurrent(id)
  }

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        Click to apply a theme (persists to <code>ao::ui::theme</code>).
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {THEME_LIST.map(id => (
          <button key={id}
            onClick={()=>onApply(id)}
            className={cn(
              "rounded-md border p-3 text-left hover:shadow transition",
              current===id && "ring-2 ring-brand-primary"
            )}
            aria-label={`Apply theme ${id}`}
          >
            <div className="font-medium capitalize mb-2">{id}</div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-6 w-10 rounded" style={{ backgroundColor: THEME_SWATCH[id].primary }} />
              <span className="inline-block h-6 w-10 rounded" style={{ backgroundColor: THEME_SWATCH[id].accent }} />
            </div>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" onClick={()=>{ localStorage.removeItem("ao::ui::theme"); toast.success("Theme cleared (reload to use default).") }}>
          Clear saved theme
        </Button>
        <Button variant="outline" onClick={()=>{ const next = cycleTheme(); if (next) onApply(next) }}>
          Cycle
        </Button>
      </div>
    </div>
  )
}

function cycleTheme(): ThemeId | null {
  const current = document.documentElement.dataset.theme as ThemeId | undefined
  const idx = current ? THEME_LIST.indexOf(current) : -1
  const next = THEME_LIST[(idx + 1) % THEME_LIST.length] as ThemeId
  return next ?? null
}

// ----------------------- New Tile Panel -----------------------

const AVAILABLE_COMPONENTS = [
  "UpcomingBooksList",
  "KanbanBoard",
  "PriorityTodoList",
  "SaltKeysDashboard",
  "Docs",
  "AdminTools",
] as const
type ComponentName = typeof AVAILABLE_COMPONENTS[number]

function NewTilePanel() {
  const existing = (manifest as Tile[])
  const [title, setTitle] = useState("")
  const [component, setComponent] = useState<ComponentName>("KanbanBoard")
  const [id, setId] = useState("")
  const [seq, setSeq] = useState<number | "">("")
  const [storageKey, setStorageKey] = useState("")

  const nextSeqSuggestion = useMemo(() => {
    const max = existing.reduce((m, t) => Math.max(m, t.seq ?? 0), 0)
    return (max || 0) + 10
  }, [existing])

  useEffect(() => {
    if (!title) return
    const s = slugify(title)
    if (!id) setId(s)
    if (!storageKey) setStorageKey(`${AO_PREFIX}${s}::state`)
  }, [title]) // eslint-disable-line

  function buildEntry(): Tile | null {
    const _id = id || slugify(title)
    if (!_id) { toast.error("Please enter a title or id."); return null }
    const _title = title || _id
    const _seq = (seq === "" ? nextSeqSuggestion : Number(seq)) || nextSeqSuggestion
    const _storageKey = storageKey || `${AO_PREFIX}${_id}::state`
    return { id: _id, title: _title, component, storageKey: _storageKey, seq: _seq }
  }

  function onDownload() {
    const entry = buildEntry(); if (!entry) return
    if (existing.some(t => t.id === entry.id)) {
      toast.error(`A tile with id "${entry.id}" already exists.`)
      return
    }
    const next = sortBySeqKeepOrder([...existing, entry])
    downloadJson("dashboards.json", next)
    toast.success("Downloaded updated dashboards.json (includes new tile)")
  }

  function onCopy() {
    const entry = buildEntry(); if (!entry) return
    const next = sortBySeqKeepOrder([...existing, entry])
    navigator.clipboard.writeText(JSON.stringify(next, null, 2))
      .then(()=>toast.success("Copied dashboards.json to clipboard"))
      .catch(()=>toast.error("Copy failed"))
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Title</Label>
          <Input value={title} onChange={e=>setTitle(e.target.value)} placeholder="My Tile"/>
        </div>
        <div className="space-y-2">
          <Label>Component</Label>
          <Select value={component} onValueChange={(v)=>setComponent(v as ComponentName)}>
            <SelectTrigger><SelectValue placeholder="Choose component" /></SelectTrigger>
            <SelectContent>
              {AVAILABLE_COMPONENTS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Id (slug)</Label>
          <Input value={id} onChange={e=>setId(slugify(e.target.value))} placeholder="auto from title"/>
        </div>
        <div className="space-y-2">
          <Label>Seq</Label>
          <Input inputMode="numeric" pattern="[0-9]*" value={seq}
                 placeholder={String(nextSeqSuggestion)}
                 onChange={(e)=>setSeq(e.target.value === "" ? "" : Number(e.target.value))}/>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label>Storage Key</Label>
          <Input value={storageKey} onChange={e=>setStorageKey(e.target.value)}
                 placeholder={`${AO_PREFIX}${id || "my-tile"}::state`}/>
          <div className="text-xs text-muted-foreground mt-1">
            Keep the <code>ao::…::state</code> convention to stay compatible with backups and stats.
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button onClick={onDownload}>Download dashboards.json (with new tile)</Button>
        <Button variant="outline" onClick={onCopy}>Copy JSON</Button>
      </div>
    </div>
  )
}

// ----------------------- New Book Panel (SaltKeys) -----------------------

function NewBookPanel() {
  const existing = (manifest as Tile[])
  const [bookTitle, setBookTitle] = useState("")
  const [slug, setSlug] = useState("")
  const [prefixTitle, setPrefixTitle] = useState(true)
  const [seq, setSeq] = useState<number | "">("")
  const nextSeqSuggestion = useMemo(() => {
    const max = existing.reduce((m, t) => Math.max(m, t.seq ?? 0), 0)
    return (max || 0) + 10
  }, [existing])

  useEffect(() => {
    if (!bookTitle) return
    if (!slug) setSlug(slugify(bookTitle))
  }, [bookTitle]) // eslint-disable-line

  function buildEntry(): Tile | null {
    const _slug = slug || slugify(bookTitle)
    if (!_slug) { toast.error("Please enter a book title or slug."); return null }
    const title = prefixTitle ? `Salt & Keys: ${bookTitle || _slug}` : (bookTitle || _slug)
    const storageKey = `${AO_PREFIX}${_slug}::state` // per-book storage
    const _seq = (seq === "" ? nextSeqSuggestion : Number(seq)) || nextSeqSuggestion
    const id = _slug // keep id simple = slug
    return { id, title, component: "SaltKeysDashboard", storageKey, seq: _seq }
  }

  function onDownload() {
    const entry = buildEntry(); if (!entry) return
    if (existing.some(t => t.id === entry.id)) {
      toast.error(`A tile with id "${entry.id}" already exists.`)
      return
    }
    const next = sortBySeqKeepOrder([...existing, entry])
    downloadJson("dashboards.json", next)
    toast.success("Downloaded dashboards.json with new SaltKeys book tile")
  }

  function onCopy() {
    const entry = buildEntry(); if (!entry) return
    const next = sortBySeqKeepOrder([...existing, entry])
    navigator.clipboard.writeText(JSON.stringify(next, null, 2))
      .then(()=>toast.success("Copied dashboards.json to clipboard"))
      .catch(()=>toast.error("Copy failed"))
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Book title</Label>
          <Input value={bookTitle} onChange={e=>setBookTitle(e.target.value)} placeholder="Twelve Words"/>
        </div>
        <div className="space-y-2">
          <Label>Slug</Label>
          <Input value={slug} onChange={e=>setSlug(slugify(e.target.value))} placeholder="twelve-words"/>
        </div>
        <div className="flex items-center space-x-2 sm:col-span-2">
          <Checkbox id="prefix" checked={prefixTitle} onCheckedChange={v=>setPrefixTitle(Boolean(v))}/>
          <Label htmlFor="prefix">Prefix title with “Salt &amp; Keys:”</Label>
        </div>
        <div className="space-y-2">
          <Label>Seq</Label>
          <Input inputMode="numeric" pattern="[0-9]*" value={seq}
                 placeholder={String(nextSeqSuggestion)}
                 onChange={(e)=>setSeq(e.target.value === "" ? "" : Number(e.target.value))}/>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label>Computed storage key</Label>
          <Input readOnly value={`${AO_PREFIX}${slug || (bookTitle?slugify(bookTitle):"your-slug")}::state`} />
          <div className="text-xs text-muted-foreground mt-1">
            The SaltKeysDashboard will use this per-book key for chapter/progress state.
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button onClick={onDownload}>Download dashboards.json (with new book)</Button>
        <Button variant="outline" onClick={onCopy}>Copy JSON</Button>
      </div>
    </div>
  )
}
