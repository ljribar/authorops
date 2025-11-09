import fs from "node:fs/promises"
import path from "node:path"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

export default async function DocsPage() {
  const file = path.join(process.cwd(), "public", "docs", "index.md")
  let md = "# Docs not found\n\nCreate **/public/docs/index.md**."
  try {
    md = await fs.readFile(file, "utf8")
  } catch {}
  return (
    <main className="container py-8">
      <article className="prose prose-invert max-w-none">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{md}</ReactMarkdown>
      </article>
    </main>
  )
}
