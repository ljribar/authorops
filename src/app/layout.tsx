import type { Metadata } from "next";
// import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils"
import Providers from "@/components/providers"

/*
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
*/

export const metadata: Metadata = {
  title: "AuthorOps",
  description: "Author operations hub",
}

// src/app/layout.tsx
import "./globals.css"

function ThemeBootScript() {
  const code = `
    try {
      var THEMES = new Set(["cobalt","jade","copper","autumn","spring"]);
      var DEF = "cobalt";
      var raw = localStorage.getItem("ao::prefs");
      var prefs = raw ? JSON.parse(raw) : {};
      var t = prefs.theme;
      if (!THEMES.has(t)) {
        // migrate legacy names like "ocean" -> cobalt
        t = DEF;
        prefs.theme = t;
        localStorage.setItem("ao::prefs", JSON.stringify(prefs));
      }
      var el = document.documentElement;
      el.setAttribute("data-theme", t || DEF);
      // clear any stale inline style="color-scheme: …"
      el.removeAttribute("style");
      // optional scheme toggle if you use it
      if (prefs.colorScheme === "dark") el.classList.add("dark");
      else el.classList.remove("dark");
    } catch {}
  `;
  // eslint-disable-next-line @next/next/no-sync-scripts
  return <script dangerouslySetInnerHTML={{ __html: code }} />
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeBootScript />
        {children}
      </body>
    </html>
  )
}
