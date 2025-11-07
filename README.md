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
