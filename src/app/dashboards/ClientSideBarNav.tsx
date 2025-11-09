// src/app/dashboards/ClientSidebarNav.tsx
"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import SideBar from "@/components/SideBar"
import { getPrefs, setPrefs, uibus } from "@/lib/uibus" // ensure setPrefs exists

// …types…

export default function ClientSidebarNav({ items }: { items: Tile[] }) {
  const pathname = usePathname()
  const router = useRouter()

  function toggleViewAndNav() {
    const inDash = pathname?.startsWith("/dashboards")
    const nextMode = inDash ? "hub" : "sidebar" // <-- decide target first
    const nextPath = inDash ? "/" : "/dashboards"

    // 1) write the target mode BEFORE routing so ViewModeRouter agrees
    try {
      const prefs = getPrefs?.() || {}
      setPrefs?.({ ...prefs, viewMode: nextMode }) // persist
      uibus?.emit?.("prefs:set", { viewMode: nextMode })
      // no emit of "view:toggle" to avoid double handling
    } catch {}

    // 2) navigate; ViewModeRouter sees matching prefs and won't bounce
    router.push(nextPath)
  }

  return (
    <SideBar>
      <div className="sticky top-4 flex h-[calc(100vh-2rem)] flex-col rounded-lg border bg-card text-foreground">
        {/* header … */}

        <nav className="flex-1 space-y-1 overflow-auto px-2 pb-2">
          {(items ?? []).map((d) => {
            const href = `/dashboards/${d.id}`
            const active = pathname === href || pathname?.startsWith(`${href}/`)
            const label = (d.title || d.id).trim()
            return (
              <Link
                key={d.id}
                href={href}
                className={cn(
                  "block rounded-md px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-secondary text-secondary-foreground"
                    : "hover:bg-secondary text-foreground"
                )}
              >
                {label}
              </Link>
            )
          })}
          {(items ?? []).length === 0 && (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              No tiles found. Check <code>src/data/dashboards.json</code>.
            </div>
          )}
        </nav>

        {/* Bottom toggle button */}
        <div className="mt-auto border-t px-4 py-4">
          <button
            type="button"
            onClick={toggleViewAndNav}
            className="group flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="Toggle view mode"
            title="Toggle view (Sidebar ↔ All-in-one)"
          >
            <Image
              src="/brand/authorops-mark.png"     // file must be at public/brand/authorops-mrk.png
              alt="AuthorOps"
              width={48}
              height={48}
              className="w-8 h-8 rounded-sm ring-1 ring-border opacity-90 group-hover:opacity-100"
              priority
              unoptimized
            />
            <span className="font-medium">
              {pathname?.startsWith("/dashboards") ? "Switch to All-in-one" : "Switch to Sidebar"}
            </span>
          </button>
        </div>
      </div>
    </SideBar>
  )
}
