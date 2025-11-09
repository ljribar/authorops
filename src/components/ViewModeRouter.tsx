// src/components/ViewModeRouter.tsx
"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { getPrefs, uibus } from "@/lib/uibus"

function wantPathForMode(mode: string) {
  return mode === "sidebar" ? "/dashboards" : "/"
}

// simple re-entrancy guard across components
function setLock(v: boolean) {
  try { sessionStorage.setItem("ao::navLock", v ? "1" : "0") } catch {}
}
function hasLock(): boolean {
  try { return sessionStorage.getItem("ao::navLock") === "1" } catch { return false }
}

export default function ViewModeRouter() {
  const router = useRouter()
  const pathname = usePathname()

  function syncToPrefs() {
    if (hasLock()) return
    const mode = getPrefs?.().viewMode || "hub"
    const want = wantPathForMode(mode)
    const inDash = pathname?.startsWith("/dashboards")
    const cur = inDash ? "/dashboards" : "/"
    if (cur !== want) {
      setLock(true)
      router.push(want)
      // release the lock after nav settles
      setTimeout(() => setLock(false), 200)
    }
  }

  useEffect(() => {
    syncToPrefs() // on mount/path change
    const off1 = uibus?.on?.("view:toggle", () => syncToPrefs())
    const off2 = uibus?.on?.("prefs:set", () => syncToPrefs())
    return () => { off1?.(); off2?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  return null
}
