// src/app/dashboards/[boardId]/ClientBoard.tsx
"use client"

import dynamic from "next/dynamic"
import { Card } from "@/components/ui/card"

type Tile = {
  id: string
  title: string
  component: string
  storageKey: string
  seq?: number
}

const LazyKanbanBoard       = dynamic(() => import("@/components/KanbanBoard"),        { ssr: false })
const LazyUpcomingBooks     = dynamic(() => import("@/components/UpcomingBooksList"),  { ssr: false })
const LazySaltKeysDashboard = dynamic(() => import("@/components/SaltKeysDashboard"),  { ssr: false })
const LazyPriorityTodoList  = dynamic(() => import("@/components/PriorityTodoList"),   { ssr: false })
const LazyAdminTools        = dynamic(() => import("@/components/AdminToolsTile"),     { ssr: false })
const LazyDocs              = dynamic(() => import("@/components/Docs").catch(() => null) as any, { ssr: false })

export default function ClientBoard({ tile }: { tile: Tile }) {
  switch (tile.component) {
    case "KanbanBoard":        return <LazyKanbanBoard storageKey={tile.storageKey} />
    case "UpcomingBooksList":  return <LazyUpcomingBooks storageKey={tile.storageKey} />
    case "SaltKeysDashboard":  return <LazySaltKeysDashboard storageKey={tile.storageKey} title={tile.title} />
    case "PriorityTodoList":   return <LazyPriorityTodoList storageKey={tile.storageKey} />
    case "AdminTools":         return <LazyAdminTools storageKey={tile.storageKey} />
    case "Docs":               return <LazyDocs storageKey={tile.storageKey} />
    default:
      return (
        <Card className="p-6 text-sm text-muted-foreground">
          Unknown component: <code>{tile.component}</code>
        </Card>
      )
  }
}
