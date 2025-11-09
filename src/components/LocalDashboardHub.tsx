"use client"

import dashboards from "@/data/dashboards.json"
import Link from "next/link"
import { usePersistentState } from "@/lib/usePersistentState"
import { BoardHost } from "@/components/BoardHost"
import GlobalHotkeys from "@/components/global-hotkeys"
import { UiToolbar } from "@/components/ui-toolbar"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

type Tile = {
  id: string
  title: string
  component: "KanbanBoard" | "UpcomingBooksList" | "SaltKeysDashboard" | "Docs"
  storageKey: string
}

function DocsSimpleTile() {
  return (
    <Card className="p-4">
      <p className="text-sm text-muted-foreground">
        AuthorOps docs render from <code>/public/docs/index.md</code>.{" "}
        <Link href="/docs" className="underline">Open docs</Link>.
      </p>
    </Card>
  )
}

function NewBoardSimpleTile() {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="font-medium">Create / Edit Dashboards</div>
          <p className="text-sm text-muted-foreground">
            Edit <code>dashboards.json</code> visually, then download & replace.
          </p>
        </div>
        <Button asChild variant="secondary">
          <a href="/new-board.html">Open Editor</a>
        </Button>
      </div>
    </Card>
  )
}

function TipsSimpleTile() {
  return (
    <Card className="p-4">
      <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
        <li><strong>/</strong> focuses search on the active tile.</li>
        <li><strong>n</strong> opens the “new” dialog.</li>
        <li><strong>v</strong> toggles compact/detailed density.</li>
        <li>Each tile saves to its own <code>storageKey</code> (e.g., <code>ao::…::state</code>).</li>
        <li>CSV/JSON import/export keep your existing shapes.</li>
      </ul>
    </Card>
  )
}

export default function LocalDashboardHub() {
  // Persist which accordion sections are open across sessions
  const [open, setOpen] = usePersistentState<string[]>("ao::hub::open", [
    dashboards[0]?.id ?? "",
  ])

  // Compose the list: your registered dashboards.json tiles plus the simple ones
  const tiles = dashboards as Tile[]
  const extras = [
    { id: "docs-link", title: "Docs", render: () => <DocsSimpleTile /> },
    { id: "new-board", title: "New Board Editor", render: () => <NewBoardSimpleTile /> },
    { id: "tips", title: "Tips", render: () => <TipsSimpleTile /> },
  ]

  return (
    <>
      <GlobalHotkeys />
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">AuthorOps — Local Dashboard Hub</h1>
        {/* Global view/density prefs + quick toggle (uses localStorage ao::ui::prefs) */}
        <UiToolbar />
      </div>

      <Accordion
        type="multiple"
        className="space-y-3"
        value={open}
        onValueChange={(v) => setOpen(v as string[])}
      >
        {tiles.map((tile) => (
          <AccordionItem key={tile.id} value={tile.id} className="border rounded-lg px-3">
            <AccordionTrigger className="text-left">
              <div className="flex w-full items-center justify-between">
                <span>{tile.title}</span>
                <div className="flex items-center gap-2">
                  {/* Deep-link to the single-board sidebar view */}
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/dashboards/${tile.id}`}>Open in Sidebar</Link>
                  </Button>
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <Card className="p-4">
                {/* BoardHost lazily loads heavy tiles via next/dynamic */}
                <BoardHost tile={tile} />
              </Card>
            </AccordionContent>
          </AccordionItem>
        ))}

        {extras.map((x) => (
          <AccordionItem key={x.id} value={x.id} className="border rounded-lg px-3">
            <AccordionTrigger className="text-left">{x.title}</AccordionTrigger>
            <AccordionContent>{x.render()}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </>
  )
}
