// src/components/Docs.tsx
"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

type DocsProps = {
  storageKey?: string // optional, not required
  src?: string        // override path if needed, defaults to /docs/index.md
}

export default function Docs({ storageKey = "ao::docs::state", src = "/docs/index.md" }: DocsProps) {
  const [md, setMd] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const containerRef = useRef<HTMLDivElement | null>(null)

  // try to load react-markdown dynamically if present
  const [Markdown, setMarkdown] = useState<null | ((props: any) => JSX.Element)>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(src, { cache: "no-cache" })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const text = await res.text()
        if (!cancelled) setMd(text)
      } catch (e: any) {
        if (!cancelled) setError(e?.message || "Failed to load docs")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [src])

  useEffect(() => {
    // optional: persist last opened docs path or scroll in localStorage
    try {
      const raw = localStorage.getItem(storageKey)
      const st = raw ? JSON.parse(raw) : {}
      if (st?.scroll && containerRef.current) {
        containerRef.current.scrollTop = st.scroll
      }
    } catch {}
    const onScroll = () => {
      try {
        const scroll = containerRef.current?.scrollTop ?? 0
        localStorage.setItem(storageKey, JSON.stringify({ scroll }))
      } catch {}
    }
    const el = containerRef.current
    el?.addEventListener("scroll", onScroll, { passive: true })
    return () => el?.removeEventListener("scroll", onScroll)
  }, [storageKey])

  useEffect(() => {
    // best-effort dynamic import; if it fails we just render <pre>
    ;(async () => {
      try {
        const mod: any = await import("react-markdown").catch(() => null)
        if (mod && typeof mod.default === "function") {
          setMarkdown(() => mod.default)
        }
      } catch {
        // ignore
      }
    })()
  }, [])

  const filtered = useMemo(() => md, [md]) // placeholder if you later add server-side filtering

  function doCopy() {
    navigator.clipboard.writeText(md).then(
      () => toast.success("Docs copied to clipboard"),
      () => toast.error("Copy failed"),
    )
  }

  function openRaw() {
    window.open(src, "_blank", "noopener,noreferrer")
  }

  function printDoc() {
    // open a print-friendly window
    const w = window.open("", "_blank", "noopener,noreferrer")
    if (!w) return
    const html = `
<!doctype html>
<html>
<head>
<meta charset="utf-8"/>
<title>Docs</title>
<style>
  body { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial; line-height: 1.6; padding: 24px; }
  pre, code { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; }
  h1,h2,h3 { margin-top: 1.2em; }
</style>
</head>
<body>
<pre>${escapeHtml(md)}</pre>
<script>window.addEventListener('load', () => setTimeout(() => window.print(), 50))</script>
</body>
</html>`
    w.document.write(html)
    w.document.close()
  }

  // naive client-side “find” highlight (viewport scroll to first match)
  function findFirst() {
    if (!query.trim()) return
    const el = containerRef.current
    if (!el) return
    const idx = md.toLowerCase().indexOf(query.trim().toLowerCase())
    if (idx < 0) { toast("No match") ; return }
    // Rough scroll: assume ~50 chars per line to approximate position
    const approxLine = Math.max(0, Math.floor(idx / 50))
    el.scrollTop = approxLine * 18 // ~line-height in px
  }

  return (
    <Card className="h-[70vh] sm:h-[75vh] flex flex-col">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="text-base">Docs</CardTitle>
        <div className="flex items-center gap-2">
          <Input
            placeholder="Find (client-side)…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && findFirst()}
            className="w-48"
          />
          <Button variant="outline" onClick={findFirst}>Find</Button>
          <Button variant="outline" onClick={doCopy}>Copy</Button>
          <Button variant="outline" onClick={openRaw}>Open raw</Button>
          <Button onClick={printDoc}>Print</Button>
        </div>
      </CardHeader>

      <CardContent className="overflow-hidden">
        <div
          ref={containerRef}
          className={cn(
            "prose prose-invert max-w-none h-[56vh] sm:h-[60vh] overflow-auto rounded border p-4",
            "prose-pre:whitespace-pre-wrap prose-code:before:content-[''] prose-code:after:content-['']"
          )}
        >
          {loading && <div className="text-sm text-muted-foreground">Loading /docs/index.md…</div>}
          {!loading && error && (
            <div className="text-sm text-red-400">Error: {error}</div>
          )}
          {!loading && !error && (
            Markdown ? (
              // react-markdown path
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              <Markdown>{filtered}</Markdown>
            ) : (
              // fallback: plain text
              <pre className="text-sm leading-relaxed">{filtered}</pre>
            )
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ---- helpers ----
function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => (
    c === "&" ? "&amp;" :
    c === "<" ? "&lt;"  :
    c === ">" ? "&gt;"  :
    c === '"' ? "&quot;":
                "&#39;"
  ))
}
