"use client";

import React, { useEffect, useState } from "react";
import LocalDashboardHub, { HubItem } from "./LocalDashboardHub";

export default function JsonDashboardHubPage() {
  const [items, setItems] = useState<HubItem[] | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/dashboards.json", { cache: "no-store" });
        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText} :: ${text}`);
        const data = JSON.parse(text);
        if (!cancelled) setItems(Array.isArray(data?.dashboards) ? data.dashboards : []);
      } catch (err) {
        console.error("dashboards.json load error →", err);
        if (!cancelled) setItems([]); // mark as loaded, but empty
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return <LocalDashboardHub items={items} />;
}
