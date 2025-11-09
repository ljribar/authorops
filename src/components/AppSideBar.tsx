"use client"

import Link from "next/link"
import Image from "next/image"
import { cn } from "@/lib/utils"

export default function AppSideBar({ className }: { className?: string }) {
  return (
    <aside
      className={cn(
        "flex h-screen w-64 shrink-0 flex-col border-r bg-background",
        className
      )}
    >
      {/* Top: your nav items go here */}
      <nav className="p-3 space-y-1 overflow-auto">
        {/* ...your links/buttons... */}
      </nav>

      {/* Bottom: pinned brand/logo */}
      <div className="mt-auto border-t p-3">
        <Link
          href="/"
          className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/60"
          aria-label="AuthorOps home"
        >
          <span className="relative inline-block h-7 w-7 shrink-0">
            <Image
              src="/brand/authorops-mark.png"
              alt="AuthorOps"
              fill
              sizes="28px"
              className="object-contain drop-shadow"
              priority
            />
          </span>
          <span className="text-xs font-semibold tracking-wide text-muted-foreground group-hover:text-foreground">
            AuthorOps
          </span>
        </Link>
      </div>
    </aside>
  )
}
