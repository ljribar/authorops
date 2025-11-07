"use client";

import React from "react";
import KanbanBoard from "./KanbanBoard";
import UpcomingBooksList from "./UpcomingBooksList";
import SaltKeysDashboard from "./SaltKeysDashboard";

const REGISTRY = { KanbanBoard, UpcomingBooksList, SaltKeysDashboard } as const;

export type HubItem = {
  id: string;
  title: string;
  description?: string;
  kind: "component" | "link" | "markdown";
  componentType?: keyof typeof REGISTRY;
  props?: Record<string, unknown>;
  href?: string;
  content?: string;
};

const card =
  "rounded-xl border border-slate-700 bg-slate-900/40 p-4 shadow-sm";
const title =
  "mb-1 text-sm font-semibold text-slate-100";
const sub =
  "text-xs text-slate-300";

export default function LocalDashboardHub({ items }: { items?: HubItem[] }) {
  // loading
  if (items === undefined) {
    return (
      <div className={`${card} text-slate-300`}>Loading dashboards…</div>
    );
  }
  // empty
  if (items.length === 0) {
    return (
      <div className={`${card} text-slate-300`}>
        No dashboards loaded yet. Check that <code>/public/dashboards.json</code> exists and is valid JSON.
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map((item) => {
        // COMPONENT TILE
        if (item.kind === "component" && item.componentType) {
          const Cmp = REGISTRY[item.componentType];
          if (!Cmp) {
            return (
              <div key={item.id} className="rounded-xl border border-rose-700/50 bg-rose-950/40 p-4 text-rose-200">
                Unknown component type: <b>{String(item.componentType)}</b>
              </div>
            );
          }
          return (
            <section key={item.id} className={card}>
              <h2 className={title}>{item.title}</h2>
              {item.description ? <p className={sub}>{item.description}</p> : null}
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              <Cmp {...(item.props as any)} />
            </section>
          );
        }

        // LINK TILE (Docs / New Board)
        if (item.kind === "link") {
          return (
            <a
              key={item.id}
              href={item.href}
              className={`${card} block hover:border-slate-500 hover:bg-slate-900`}
            >
              <div className={title}>{item.title}</div>
              {item.description ? <div className={sub}>{item.description}</div> : null}
            </a>
          );
        }

        // MARKDOWN TILE (Tips)
        if (item.kind === "markdown") {
          return (
            <article key={item.id} className={card}>
              <div className={title}>{item.title}</div>
              {/* simple, readable markdown-ish block */}
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {item.content}
              </div>
            </article>
          );
        }

        return null;
      })}
    </div>
  );
}
