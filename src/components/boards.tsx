"use client"

import dynamic from "next/dynamic"
import { Card } from "@/components/ui/card"

// lazy wrappers (heavy)
export const LazyKanban = dynamic(() => import("@/components/KanbanBoard"), {
  ssr: false,
  loading: () => <Card className="p-6">Loading Kanban…</Card>,
})
export const LazyUpcoming = dynamic(() => import("@/components/UpcomingBooksList"), {
  ssr: false,
  loading: () => <Card className="p-6">Loading Upcoming Books…</Card>,
})
export const LazySaltKeys = dynamic(() => import("@/components/SaltKeysDashboard"), {
  ssr: false,
  loading: () => <Card className="p-6">Loading Salt & Keys…</Card>,
})
export const LazyPriorityTodo = dynamic(() => import("@/components/PriorityTodoList"), {
  ssr: false,
  loading: () => <Card className="p-6">Loading To-Do…</Card>,
})

// light component example for docs
export function DocsTile() {
  return (
    <Card className="p-6">
      <p className="text-sm text-muted-foreground">
        Docs live at <code>/docs</code>. <a className="underline" href="/docs">Open docs</a>.
      </p>
    </Card>
  )
}
