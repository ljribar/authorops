"use client"

import type { FC } from "react"
import { LazyKanban, LazySaltKeys, LazyUpcoming, LazyPriorityTodo } from "@/components/boards"
import DocsTile from "@/components/tiles/DocsTile"
import NewBoardTile from "@/components/tiles/NewBoardTile"

type Tile = {
  id: string
  title: string
  component: "KanbanBoard" | "UpcomingBooksList" | "SaltKeysDashboard" | "Docs" | "NewBoard"
  storageKey: string
}

export const BoardHost: FC<{ tile: Tile }> = ({ tile }) => {
  switch (tile.component) {
    case "KanbanBoard":
      return <LazyKanban storageKey={tile.storageKey} />
    case "UpcomingBooksList":
      return <LazyUpcoming storageKey={tile.storageKey} listTitle="Upcoming Books" />
    case "SaltKeysDashboard":
      // 👇 Pass the book title through so the dashboard shows "{title} — Chapters"
      return <LazySaltKeys storageKey={tile.storageKey} bookTitle={tile.title} />
    case "PriorityTodoList":
      return <LazyPriorityTodo storageKey={tile.storageKey} listTitle={tile.title} />

    case "Docs":
      return <DocsTile />
    case "NewBoard":
      return <NewBoardTile />
    default:
      return null
  }
}
