"use client"

import dashboards from "@/data/dashboards.json"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Card } from "@/components/ui/card"
import { BoardHost } from "@/components/BoardHost"
import { usePersistentState } from "@/lib/usePersistentState"
import { GlobalHotkeys } from "@/components/global-hotkeys"
import { UiToolbar } from "@/components/ui-toolbar"

export default function AllInOneHub() {
  const [open, setOpen] = usePersistentState<string[]>("ao::hub::open", [])

  // Multiple accordion — store array of open ids
  const ids = (dashboards as any[]).map(d => d.id)

  return (
    <>
      <GlobalHotkeys />
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">AuthorOps — All-in-one</h1>
        <UiToolbar />
      </div>
      <Accordion type="multiple" value={open} onValueChange={(v) => setOpen(v as string[])} className="space-y-3">
        {ids.map(id => {
          const tile = (dashboards as any[]).find(d => d.id === id)!
          return (
            <AccordionItem key={id} value={id} className="border rounded-lg px-3">
              <AccordionTrigger className="text-left">{tile.title}</AccordionTrigger>
              <AccordionContent>
                <Card className="p-4">
                  <BoardHost tile={tile} />
                </Card>
              </AccordionContent>
            </AccordionItem>
          )
        })}
      </Accordion>
    </>
  )
}
