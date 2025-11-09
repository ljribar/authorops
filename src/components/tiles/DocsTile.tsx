"use client"

import { useEffect, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export default function DocsTile() {
  const [md, setMd] = useState<string>("")

  useEffect(() => {
    // render /public/docs/index.md
    fetch("/docs/index.md")
      .then(r => r.ok ? r.text() : Promise.reject())
      .then(setMd)
      .catch(() => setMd("# Docs not found\n\nCreate **/public/docs/index.md**."))
  }, [])

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="font-medium">Project Docs</div>
        <Button asChild size="sm" variant="secondary">
          <a href="/docs">Open full page</a>
        </Button>
      </div>

      <div className="prose prose-invert max-w-none text-sm leading-relaxed max-h-80 overflow-y-auto">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>
          {md || "Loading…"}
        </ReactMarkdown>
      </div>
    </Card>
  )
}
