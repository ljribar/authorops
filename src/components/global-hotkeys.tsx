// src/components/global-hotkeys.tsx
"use client"

import { useEffect } from "react"
import { configureHotkeys } from "@/lib/uibus"

export default function GlobalHotkeys() {
  useEffect(() => {
    // Attach on mount
    configureHotkeys({
      enabled: true,
      map: { "/": "search.open", n: "tile.new", v: "view.toggle" },
    })
    // Detach on unmount (safe; it's ref-counted)
    return () => configureHotkeys({ enabled: false })
  }, [])

  return null
}
