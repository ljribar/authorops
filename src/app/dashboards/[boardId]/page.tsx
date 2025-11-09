// src/app/dashboards/[boardId]/page.tsx
import { notFound } from "next/navigation"
import manifest from "@/data/dashboards.json"
import ClientBoard from "./ClientBoard"

type Tile = {
  id: string
  title: string
  component: string
  storageKey: string
  seq?: number
}

export default async function DashboardById({
  params,
}: {
  params: Promise<{ boardId: string }>
}) {
  const { boardId } = await params   // ⬅️ unwrap the promise

  const tiles = manifest as Tile[]
  const t = tiles.find((x) => x.id === boardId)
  if (!t) notFound()

  return (
    <div className="mx-auto w-full max-w-5xl p-4 sm:p-6">
      <div className="mb-3">
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <div className="text-xs text-muted-foreground">
          <code>{t.id}</code> · {t.component}
          {typeof t.seq === "number" ? ` · seq ${t.seq}` : ""}
        </div>
      </div>
      <ClientBoard tile={t} />
    </div>
  )
}
