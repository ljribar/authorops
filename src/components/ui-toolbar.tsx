"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { usePersistentState } from "@/lib/usePersistentState"

export function UiToolbar() {
  const [prefs, setPrefs] = usePersistentState("ao::ui::prefs", {
    density: "compact" as "compact" | "detailed",
    viewMode: "single" as "single" | "all",
  })

  // Whenever density changes globally, emit toggle so listening tiles can react.
  useEffect(() => {
    // noop here; tiles already persist their own density.
  }, [prefs.density])

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">{prefs.viewMode === "single" ? "Single Board" : "All-in-one"}</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setPrefs(p => ({ ...p, viewMode: "single" }))}>
            Single Board (sidebar)
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setPrefs(p => ({ ...p, viewMode: "all" }))}>
            All-in-one (collapsible)
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary">{prefs.density === "compact" ? "Compact" : "Detailed"}</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setPrefs(p => ({ ...p, density: "compact" }))}>Compact</DropdownMenuItem>
          <DropdownMenuItem onClick={() => setPrefs(p => ({ ...p, density: "detailed" }))}>Detailed</DropdownMenuItem>
          <DropdownMenuItem onClick={() => emitUi("toggleView")}>Toggle current (v)</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
