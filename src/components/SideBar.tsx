// src/components/SideBar.tsx
"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

type SideBarProps = {
  children: React.ReactNode
  className?: string
}

/**
 * Minimal sidebar container. It renders children exactly where you put them.
 * Add/override styles via the className prop from parent layouts.
 */
export default function SideBar({ children, className }: SideBarProps) {
  return (
    <aside
      className={cn(
        // sensible defaults; parent can override/extend
        "w-full",
        className
      )}
    >
      {children}
    </aside>
  )
}
