"use client"

import { useMemo, useState } from "react"
import dashboardsSrc from "@/data/dashboards.json"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { toast } from "sonner"

type DashTile = { id: string; title: string; component: string; storageKey: string }

// --- utils ---
function download(name: string, text: string, mime = "application/json") {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "book"
}

function sid() {
  return Math.random().toString(36).slice(2, 9)
}

// --- component ---
export default function NewBoardTile() {
  // Source of truth from current dashboards.json (user can load a different one too)
  const [base, setBase] = useState<DashTile[]>(() => dashboardsSrc as unknown as DashTile[])
  const ids = useMemo(() => new Set(base.map(b => b.id)), [base])

  // Dialog state
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [quickStart, setQuickStart] = useState(true)        // seed on by default
  const [seedCount, setSeedCount] = useState<number>(10)    // 👈 choose how many chapters

  const suggestedId = useMemo(() => {
    let baseId = slugify(title || "new-book")
    if (!ids.has(baseId)) return baseId
    let i = 2
    while (ids.has(`${baseId}-${i}`)) i++
    return `${baseId}-${i}`
  }, [title, ids])

  const newTile: DashTile = useMemo(() => ({
    id: suggestedId,
    title: title.trim() || "Untitled Book",
    component: "SaltKeysDashboard",
    storageKey: `ao::${suggestedId}::state`,
  }), [suggestedId, title])

  function addSaltKeys() {
    if (!title.trim()) {
      toast.error("Please enter a book title")
      return
    }

    // Merge into dashboards list (for download)
    const merged = [...base, newTile]
    setBase(merged)

    // ✅ Quick-start: seed chapters into localStorage under this tile's storageKey
    if (quickStart && typeof window !== "undefined") {
      const count = Number.isFinite(seedCount) ? Math.max(1, Math.min(50, Math.floor(seedCount))) : 10
      const seeded = {
        density: "compact" as const,
        search: "",
        sortKey: "index" as const,
        sortDir: "asc" as const,
        chapters: Array.from({ length: count }, (_, i) => ({
          id: sid(),
          index: i + 1,
          title: `Chapter ${i + 1}`,
          status: "Outline" as const,
          words: undefined,
          note: i === 0 ? "Seeded chapter—replace with your real title/notes." : "",
          done: false,
        })),
      }
      try {
        window.localStorage.setItem(newTile.storageKey, JSON.stringify(seeded))
      } catch {
        // ignore quota errors etc.
      }
    }

    setOpen(false)
    toast.success(`Added "${newTile.title}" — Download the updated dashboards.json next`)
  }

  function exportDash() {
    download("dashboards.json", JSON.stringify(base, null, 2))
  }

  function importDash(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const arr = JSON.parse(String(reader.result))
        if (!Array.isArray(arr)) throw new Error("Expected array")
        for (const t of arr) {
          if (!t || typeof t !== "object") throw new Error("Bad entry")
          if (!t.id || !t.title || !t.component || !t.storageKey) throw new Error("Missing keys")
        }
        setBase(arr)
        toast.success("Loaded dashboards.json")
      } catch (err: any) {
        toast.error(`Invalid dashboards.json${err?.message ? ` — ${err.message}` : ""}`)
      }
    }
    reader.readAsText(f)
    e.target.value = ""
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <div className="font-medium">Create / Edit Dashboards</div>
          <p className="text-sm text-muted-foreground">
            Visual editor at <code>/new-board.html</code>. Or add a SaltKeys book here and download the updated JSON.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="secondary">
            <a href="/new-board.html">Open Editor</a>
          </Button>
          <Button variant="outline" onClick={exportDash}>Download JSON</Button>
          <label className="inline-flex">
            <input type="file" className="hidden" accept="application/json" onChange={importDash}/>
            <Button variant="outline">Load JSON…</Button>
          </label>
          <Button onClick={() => setOpen(true)}>Add SaltKeys Book</Button>
        </div>
      </div>

      <div className="text-xs text-muted-foreground">
        <div className="mb-1">Current tiles: {base.length}</div>
        <ul className="flex flex-wrap gap-2">
          {base.map((d:any) => (
            <li key={d.id} className="px-2 py-0.5 rounded bg-secondary">{d.id}</li>
          ))}
        </ul>
      </div>

      {/* Add SaltKeys Book Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add SaltKeys Book</DialogTitle>
          </DialogHeader>

          <div className="grid gap-3">
            <Input
              autoFocus
              placeholder="Book title (e.g., Salt & Keys: Twelve Words)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            {/* Seeding controls */}
            <div className="grid grid-cols-[auto_1fr] items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={quickStart}
                  onChange={(e) => setQuickStart(e.target.checked)}
                  className="h-4 w-4 accent-current"
                />
                Seed chapters
              </label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  max={50}
                  step={1}
                  value={seedCount}
                  onChange={(e) => setSeedCount(Number(e.target.value))}
                  className="w-24"
                  disabled={!quickStart}
                />
                <span className="text-sm text-muted-foreground">chapters (1–50)</span>
              </div>
            </div>

            <div className="text-xs text-muted-foreground space-y-1">
              <div><span className="font-medium">id:</span> <code>{suggestedId}</code></div>
              <div><span className="font-medium">component:</span> <code>SaltKeysDashboard</code></div>
              <div><span className="font-medium">storageKey:</span> <code>{newTile.storageKey}</code></div>
            </div>

            <div className="rounded-md border p-3 bg-card">
              <div className="text-xs mb-1 font-medium">Preview (dashboards.json entry)</div>
              <pre className="text-xs overflow-auto">
{`{
  "id": "${newTile.id}",
  "title": "${newTile.title}",
  "component": "SaltKeysDashboard",
  "storageKey": "${newTile.storageKey}"
}`}
              </pre>
            </div>

            <p className="text-xs text-muted-foreground">
              Seeding stores chapters **locally** in this browser’s <code>localStorage</code>.
              To move between machines, export/import from the SaltKeys dashboard.
            </p>
          </div>

          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={addSaltKeys} disabled={!title.trim()}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
