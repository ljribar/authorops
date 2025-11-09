# Dashboards Hub (Local-First)

[![Last commit](https://img.shields.io/github/last-commit/ljribar/dashboards-hub)](https://github.com/ljribar/dashboards-hub/commits/main)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-14+-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)
![Tailwind](https://img.shields.io/badge/TailwindCSS-3.x-38BDF8)
![pnpm](https://img.shields.io/badge/pnpm-9.x-orange)
[![Demo](https://img.shields.io/badge/Demo-/dashboards-success)](/dashboards)

Local-first author dashboards: a JSON-driven Hub that renders modules like a Kanban board and an Upcoming Books list.  
Everything saves to **localStorage**—no backend required.

## Quick Start
1. Run `pnpm dev`
2. Visit **/dashboards**
3. Edit `public/dashboards.json` to add or remove tiles.

## Included
- `KanbanBoard.tsx` — drag & drop, WIP limits, export/import
- `UpcomingBooksList.tsx` — CSV import (Append/Replace), CSV/JSON export, Sort by Date/Status, row colors, drag-order
- `JsonDashboardHubPage.tsx` — loads `/public/dashboards.json` and renders tiles
- Presets in `/public`: marketing pipeline, evergreen calendar, bookseller/librarian pipeline, upcoming books
- `dashboards.schema.json` — schema for config

See `/public/*.json` presets and the comments inside components for customization.

# shadcn/ui setup (AuthorOps)

## 1) Initialize

```bash
pnpm dlx shadcn@latest init --defaults
```

*(Accept defaults unless you have a custom components path.)*

## 2) Add required components

These match imports already present in your codebase:

```bash
pnpm dlx shadcn@latest add accordion
pnpm dlx shadcn@latest add alert-dialog
pnpm dlx shadcn@latest add badge
pnpm dlx shadcn@latest add button
pnpm dlx shadcn@latest add card
pnpm dlx shadcn@latest add checkbox
pnpm dlx shadcn@latest add dialog
pnpm dlx shadcn@latest add dropdown-menu
pnpm dlx shadcn@latest add input
pnpm dlx shadcn@latest add label
pnpm dlx shadcn@latest add select
pnpm dlx shadcn@latest add table
pnpm dlx shadcn@latest add tabs
pnpm dlx shadcn@latest add tooltip
pnpm dlx shadcn@latest add sonner   # Toasts
```

> If your components live under a different directory, add `--path src/components` (or your path) to each command.

## 3) Wire the toaster once

Place this near the root (e.g., `src/app/layout.tsx`):

```tsx
import { Toaster } from "@/components/ui/sonner"

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  )
}
```

## 4) Components → usage map (quick reference)

* **Accordion** — All-in-one hub (`app/page.tsx`) collapsible tiles.
* **AlertDialog** — Admin tile “wipe all / wipe namespace” confirmations.
* **Badge** — “unsaved/clean” indicators in Admin → Reorder.
* **Button** — Everywhere (actions).
* **Card** — Tile chrome (Docs, Admin, Skeletons).
* **Checkbox** — Admin → Backup options.
* **Dialog** — Admin → Restore preview modal.
* **DropdownMenu** — Reserved for future toolbar actions (you mentioned wanting it).
* **Input** — Search bars, seq fields, file pickers.
* **Label** — Form labels in Admin.
* **Select** — Component picker, status dropdowns.
* **Table** — Admin stats & reorder list.
* **Tabs** — Admin tabs (Reorder / Backup / Themes / New Tile / New Book).
* **Tooltip** — Icon button hovers.
* **Sonner (Toaster)** — Toasts from `sonner` (used across tiles).

## 5) After adding

```bash
rm -rf .next
pnpm dev
```

## 6) Optional handy extras (often useful)

If you find yourself needing them later:

```bash
pnpm dlx shadcn@latest add separator
pnpm dlx shadcn@latest add scroll-area
pnpm dlx shadcn@latest add skeleton
pnpm dlx shadcn@latest add switch
```

That’s it—this list covers all the UI primitives referenced by your current Admin + Hub + Docs components, so imports like `@/components/ui/alert-dialog` will resolve cleanly.
