// src/app/page.tsx
"use client"

import { useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import rawManifest from "@/data/dashboards.json"

// shadcn/ui
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"

// helpers
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import ViewModeRouter from "@/components/ViewModeRouter"

// If you have these (recommended). If not, the guards below will no-op safely.
import { uibus, getPrefs, toggleViewMode, configureHotkeys } from "@/lib/uibus"

// ---------- Types ----------
type TileDef = {
  id: string
  title?: string
  component: string
  storageKey: string
  seq?: number | string
}

// ---------- Helpers (defensive) ----------
function toArray<T = unknown>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : []
}

// Accept [..] or {tiles:[..]} or {dashboards:[..]} and strip malformed entries
function coerceTiles(input: any): TileDef[] {
  const base = Array.isArray(input)
    ? input
    : Array.isArray(input?.tiles)
    ? input.tiles
    : Array.isArray(input?.dashboards)
    ? input.dashboards
    : []
  return base.filter(
    (t: any) =>
      t &&
      typeof t === "object" &&
      typeof t.id === "string" &&
      typeof t.component === "string" &&
      typeof t.storageKey === "string"
  )
}

function sortTiles<T extends { seq?: number | string; title?: string }>(a?: T, b?: T) {
  if (!a && !b) return 0
  if (!a) return 1
  if (!b) return -1
  const sa = Number.isFinite(Number(a.seq)) ? Number(a.seq) : Infinity
  const sb = Number.isFinite(Number(b.seq)) ? Number(b.seq) : Infinity
  if (sa !== sb) return sa - sb
  const ta = (a.title ?? "").toLowerCase()
  const tb = (b.title ?? "").toLowerCase()
  return ta.localeCompare(tb)
}

// ---------- Lazy component registry ----------
const LazyKanbanBoard       = dynamic(() => import("@/components/KanbanBoard"),        { ssr: false, loading: () => <SkeletonCard label="Kanban Board" /> })
const LazyUpcomingBooks     = dynamic(() => import("@/components/UpcomingBooksList"),  { ssr: false, loading: () => <SkeletonCard label="Upcoming Books" /> })
const LazySaltKeysDashboard = dynamic(() => import("@/components/SaltKeysDashboard"),  { ssr: false, loading: () => <SkeletonCard label="Salt & Keys" /> })
const LazyPriorityTodoList  = dynamic(() => import("@/components/PriorityTodoList"),   { ssr: false, loading: () => <SkeletonCard label="Author To-Dos" /> })
const LazyAdminTools        = dynamic(() => import("@/components/AdminToolsTile"),     { ssr: false, loading: () => <SkeletonCard label="Admin" /> })
const LazyDocs              = dynamic(() => import("@/components/Docs").catch(() => null) as any, { ssr: false, loading: () => <SkeletonCard label="Docs" /> })

function SkeletonCard({ label }: { label: string }) {
  return (
    <Card className="p-6">
      <div className="h-4 w-40 mb-3 animate-pulse rounded bg-muted" />
      <div className="h-3 w-72 mb-2 animate-pulse rounded bg-muted" />
      <div className="h-3 w-56 animate-pulse rounded bg-muted" />
      <div className="mt-4 text-xs text-muted-foreground">{label} is loading…</div>
    </Card>
  )
}

function TileHost({ def }: { def: TileDef }) {
  switch (def.component) {
    case "KanbanBoard":
      return <LazyKanbanBoard storageKey={def.storageKey} />
    case "UpcomingBooksList":
      return <LazyUpcomingBooks storageKey={def.storageKey} />
    case "SaltKeysDashboard":
      return <LazySaltKeysDashboard storageKey={def.storageKey} title={def.title} />
    case "PriorityTodoList":
      return <LazyPriorityTodoList storageKey={def.storageKey} />
    case "AdminTools":
    case "AdminToolsTile":
      return <LazyAdminTools storageKey={def.storageKey} />
    case "Docs":
      return <LazyDocs storageKey={def.storageKey} />
    default:
      return (
        <Card className="p-6 text-sm text-muted-foreground">
          Unknown component: <code>{def.component}</code>
        </Card>
      )
  }
}

// ---------- Persistent open/closed state ----------
const OPEN_NS = "ao::hub::open" // stores array of open tile ids

function loadOpen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(OPEN_NS) || "[]")
  } catch {
    return []
  }
}
function saveOpen(ids: string[]) {
  try {
    localStorage.setItem(OPEN_NS, JSON.stringify(ids))
  } catch {}
}

// ---------- Page (All-in-One Hub) ----------
export default function HubPage() {
  // 1) base tiles from manifest
  const tiles = useMemo(() => coerceTiles(rawManifest as any), [])

  // 2) sorted (array-safe)
  const sorted = useMemo(() => {
    const arr = toArray<TileDef>(tiles).filter(Boolean)
    return arr.slice().sort(sortTiles)
  }, [tiles])

  // 3) search filter
  const [query, setQuery] = useState("")
  const filtered = useMemo(() => {
    const list = toArray<TileDef>(sorted)
    const q = query.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (t) =>
        (t.title ?? "").toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.component.toLowerCase().includes(q)
    )
  }, [sorted, query])

  // 4) open/closed accordion state
  const [open, setOpen] = useState<string[]>([])
  useEffect(() => {
    setOpen(loadOpen())
    // hotkeys (guard if uibus not present)
    try {
      configureHotkeys?.({
        enabled: true,
        map: { "/": "search.open", n: "tile.new", v: "view.toggle" },
      })
      const offCmd = uibus?.on?.("command", ({ id }: { id: string }) => {
        if (id === "search.open") {
          focusSearch()
        } else if (id === "view.toggle") {
          toggleViewMode?.()
          toast.success?.(`View: ${getPrefs?.().viewMode}`)
          applyViewNav()
        } else if (id === "tile.new") {
          // ensure Admin tile is open
          setOpen((prev) => {
            const next = prev.includes("admin") ? prev : [...prev, "admin"]
            saveOpen(next)
            return next
          })
        }
      })
      return () => {
        offCmd?.()
        configureHotkeys?.({ enabled: false })
      }
    } catch {
      // ignore
    }
  }, [])

  function onAccordionChange(next: string | string[]) {
    const arr = Array.isArray(next) ? next : [next]
    setOpen(arr)
    saveOpen(arr)
  }

  function openAll() {
    const ids = toArray(filtered).map((t) => t.id)
    setOpen(ids)
    saveOpen(ids)
  }
  function closeAll() {
    setOpen([])
    saveOpen([])
  }

  function focusSearch() {
    const el = document.getElementById("hub-search") as HTMLInputElement | null
    el?.focus()
    el?.select()
  }

  function applyViewNav() {
    try {
      const vm = getPrefs?.().viewMode
      if (vm === "sidebar") window.location.href = "/dashboards"
      else window.location.href = "/"
    } catch {
      // no-op
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-8">
      <ViewModeRouter />

      <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">AuthorOps Hub</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={openAll}>Open all</Button>
          <Button variant="outline" onClick={closeAll}>Close all</Button>
          <Button
            variant="default"
            onClick={() => {
              toggleViewMode?.()
              toast.success?.(`View: ${getPrefs?.().viewMode}`)
              applyViewNav()
            }}
          >
            Toggle View (v)
          </Button>
        </div>
      </header>

      <div className="mb-4 flex items-center gap-2">
        <Input
          id="hub-search"
          placeholder="Search tiles (/, id, title, component)…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="max-w-xl"
        />
        <Button variant="outline" onClick={() => setQuery("")}>Clear</Button>
      </div>

      <Accordion
        type="multiple"
        value={toArray(open).filter((id) => toArray(filtered).some((t) => t.id === id))}
        onValueChange={onAccordionChange}
        className="space-y-2"
      >
        {toArray(filtered).map((t) => (
          <AccordionItem key={t.id} value={t.id} className="rounded-lg border px-3">
            <AccordionTrigger className="text-left">
              <div className="flex w-full items-center justify-between pr-2">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{t.title || t.id}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    <code>{t.id}</code> · {t.component}
                    {Number.isFinite(Number(t.seq)) ? ` · seq ${Number(t.seq)}` : ""}
                  </span>
                </div>
                <span className="ml-4 shrink-0 text-xs text-muted-foreground">click to toggle</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pb-4">
              <div className="pt-2">
                <TileHost def={t} />
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}

        {toArray(filtered).length === 0 && (
          <div className="rounded-lg border p-6 text-sm text-muted-foreground">
            No tiles match <code>{query}</code>.
          </div>
        )}
      </Accordion>

      <footer className="mt-8 flex items-center justify-between text-xs text-muted-foreground">
        <div>
          Hotkeys: <kbd>/</kbd> search, <kbd>n</kbd> new tile (opens Admin), <kbd>v</kbd> toggle view
        </div>
        <div>Open: {toArray(open).length} / {toArray(sorted).length}</div>
      </footer>
    </div>
  )
}
