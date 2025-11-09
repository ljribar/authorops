// src/app/dashboards/page.tsx
import { redirect } from "next/navigation"
import manifest from "@/data/dashboards.json"

type Tile = { id: string; title: string; component: string; storageKey: string; seq?: number }
const tiles = (manifest as Tile[]) ?? []

// Accept array OR {tiles:[...]} OR {dashboards:[...]} and filter bad entries
function coerceTiles(input: any) {
  const arr = Array.isArray(input)
    ? input
    : Array.isArray(input?.tiles)
    ? input.tiles
    : Array.isArray(input?.dashboards)
    ? input.dashboards
    : []
  // keep only objects with an id/title/component/storageKey
  return arr.filter(
    (t: any) =>
      t &&
      typeof t === "object" &&
      typeof t.id === "string" &&
      typeof t.component === "string" &&
      typeof t.storageKey === "string"
  )
}

function sortTiles<T extends { seq?: number | string; title?: string }>(a?: T, b?: T) {
  // if something undefined sneaks in, push it to the end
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


export default function DashboardsIndex() {
  if (!tiles.length) return null
  // if you already have `tiles` (array-ish)
  const first = (Array.isArray(tiles) ? tiles : [])
    .filter(Boolean)                // drop undefined/null
    .slice()                        // don't mutate original
    .sort(sortTiles)[0] ?? null     // null when empty

  redirect(`/dashboards/${first.id}`)
}
