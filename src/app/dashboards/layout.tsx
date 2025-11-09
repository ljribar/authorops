// src/app/dashboards/layout.tsx
import manifest from "@/data/dashboards.json"
import ClientSideBarNav from "./ClientSideBarNav"

type Tile = {
  id: string
  title: string
  component: string
  storageKey: string
  seq?: number
}

// Accept array OR {tiles:[...]} OR {dashboards:[...]}
function coerceTiles(input: any): Tile[] {
  if (Array.isArray(input)) return input
  if (Array.isArray(input?.tiles)) return input.tiles
  if (Array.isArray(input?.dashboards)) return input.dashboards
  return []
}
function sortTiles<T extends { seq?: number | string; title?: string }>(a: T, b: T) {
  // if something undefined sneaks in, push it to the end
  if (!a && !b) return 0
  if (!a) return 1
  if (!b) return -1
  const sa = Number.isFinite(Number(a.seq)) ? Number(a.seq) : Infinity
  const sb = Number.isFinite(Number(b.seq)) ? Number(b.seq) : Infinity
  if (sa !== sb) return sa - sb
  // stable tiebreakers:
  const ta = (a.title ?? "").toLowerCase()
  const tb = (b.title ?? "").toLowerCase()
  return ta.localeCompare(tb)
}

export default function DashboardsLayout({ children }: { children: React.ReactNode }) {
  const items = coerceTiles(manifest as any).sort(sortTiles)

  return (
    <div className="grid grid-cols-12 gap-6 p-6">
      <aside className="col-span-12 md:col-span-3 lg:col-span-3">
        <ClientSideBarNav items={items} />
      </aside>
      <main className="col-span-12 md:col-span-9 lg:col-span-9">{children}</main>
    </div>
  )
}
