"use client";

import React, { useEffect, useState } from "react";

export default function DocsPage() {
  const [md, setMd] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Try /docs/index.md first, then fallback to /README.md if you later copy one into /public
        const tryPaths = ["/docs/index.md", "/README.md"];
        let text: string | null = null;
        for (const p of tryPaths) {
          const res = await fetch(p, { cache: "no-store" });
          if (res.ok) {
            text = await res.text();
            break;
          }
        }
        if (!text) throw new Error("No docs found in /public");
        if (!cancelled) setMd(text);
      } catch (e: any) {
        if (!cancelled) setErr(e?.message ?? "Failed to load docs.");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (err) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-border bg-background/40 p-6 text-foreground">
        <h1 className="mb-2 text-lg font-semibold text-foreground">Docs</h1>
        <p className="text-sm text-rose-300">Error: {err}</p>
        <p className="mt-2 text-sm text-foreground">
          Create <code>/public/docs/index.md</code> to get started.
        </p>
      </div>
    );
  }

  if (!md) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-border bg-background/40 p-6 text-foreground">
        Loading docs…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl rounded-xl border border-border bg-background/40 p-6 text-foreground">
      <h1 className="mb-4 text-lg font-semibold text-foreground">Docs</h1>
      {/* Simple, readable markdown block; if you add a parser later, replace this */}
      <pre className="whitespace-pre-wrap text-sm leading-relaxed">{md}</pre>
    </div>
  );
}
