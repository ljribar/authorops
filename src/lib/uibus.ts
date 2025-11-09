// src/lib/uibus.ts

const THEMES = new Set(["cobalt", "jade", "copper", "autumn", "spring"])
const DEFAULT_THEME = "cobalt"

export type UiDensity = "comfortable" | "compact";

export type UiViewMode = "all-in-one" | "sidebar";

export type ToastKind = "info" | "success" | "warning" | "error";

export type UiPrefs = {
  theme: UiTheme;              // color theme token (also supports shadcn tokens)
  density: UiDensity;          // row/card density
  viewMode: UiViewMode;        // which UX mode is active
  sidebarOpen: boolean;        // for /dashboards layout
  lastTab?: string;            // last admin tab, etc.
};

export type HotkeyPayload = {
  key: string;           // normalized single key or combo
  rawEvent?: KeyboardEvent;
};

export type CommandPayload = {
  id: string;            // e.g., "search.open", "tile.new", "view.toggle"
  args?: Record<string, unknown>;
};

export type TileNavPayload = {
  id: string;            // tile id from dashboards.json
  action: "open" | "focus" | "close";
};

export type ToastPayload = {
  kind?: ToastKind;
  title: string;
  description?: string;
  durationMs?: number;   // optional UI hint
};

// ---------- Event Map ----------
export type UiEvents = {
  "hotkey": HotkeyPayload;                  // global hotkey stream
  "command": CommandPayload;                // abstract command stream
  "theme:set": { theme: UiTheme };          // set theme token
  "theme:toggle-dark": {};                  // toggle system<->dark
  "prefs:set": Partial<UiPrefs>;            // patch persisted prefs
  "prefs:loaded": UiPrefs;                  // fired on first load
  "view:toggle": {};                        // all-in-one <-> sidebar
  "sidebar:toggle": {};                     // open/close
  "tile:navigate": TileNavPayload;          // open/focus/close a tile
  "toast": ToastPayload;                    // show toasts
};

// ---------- Local Storage ----------
const NS = "ao::ui::prefs";
const DEFAULT_PREFS: UiPrefs = {
  theme: "system",
  density: "comfortable",
  viewMode: "all-in-one",
  sidebarOpen: true,
  lastTab: undefined,
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T } catch { return fallback }
}

let _prefs: UiPrefs = loadPrefs();

function loadPrefs(): UiPrefs {
  const stored = safeParse<UiPrefs>(typeof window !== "undefined" ? localStorage.getItem(NS) : null, DEFAULT_PREFS);
  return { ...DEFAULT_PREFS, ...stored };
}

function savePrefs(next: Partial<UiPrefs>) {
  _prefs = { ..._prefs, ...next };
  try { localStorage.setItem(NS, JSON.stringify(_prefs)) } catch {}
}

// ---------- Simple Event Bus ----------
type Handler<T> = (payload: T) => void;

class EventBus<EvtMap extends Record<string, any>> {
  private m = new Map<keyof EvtMap, Set<Handler<any>>>();

  on<K extends keyof EvtMap>(evt: K, fn: Handler<EvtMap[K]>): () => void {
    const set = this.m.get(evt) ?? new Set();
    set.add(fn);
    this.m.set(evt, set);
    return () => set.delete(fn);
  }

  once<K extends keyof EvtMap>(evt: K, fn: Handler<EvtMap[K]>): () => void {
    const off = this.on(evt, (p: EvtMap[K]) => { off(); fn(p) });
    return off;
  }

  emit<K extends keyof EvtMap>(evt: K, payload: EvtMap[K]): void {
    const set = this.m.get(evt);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      try { fn(payload) } catch (e) { /* no-op */ }
    }
  }

  clear() { this.m.clear() }
}

export const uibus = new EventBus<UiEvents>();

// ---------- Public API ----------
export function getPrefs(): UiPrefs { return _prefs }

export function setPrefs(patch: Partial<UiPrefs>) {
  savePrefs(patch);
  uibus.emit("prefs:set", patch);
}

export function setTheme(theme: UiTheme) {
  setPrefs({ theme });
  // reflect theme token to document for CSS/vars (optional)
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme;
    if (theme === "dark") document.documentElement.classList.add("dark");
    else if (theme === "light") document.documentElement.classList.remove("dark");
  }
  uibus.emit("theme:set", { theme });
}

export function toggleViewMode() {
  const next: UiViewMode = _prefs.viewMode === "all-in-one" ? "sidebar" : "all-in-one";
  setPrefs({ viewMode: next });
  uibus.emit("view:toggle", {});
}

export function toggleSidebar() {
  setPrefs({ sidebarOpen: !_prefs.sidebarOpen });
  uibus.emit("sidebar:toggle", {});
}

export function toast(payload: ToastPayload) {
  uibus.emit("toast", payload);
}

export function sendCommand(id: string, args?: Record<string, unknown>) {
  uibus.emit("command", { id, args });
}

export function onCommand(id: string, fn: () => void) {
  return uibus.on("command", (p) => { if (p.id === id) fn() })
}

export function navigateTile(id: string, action: TileNavPayload["action"] = "open") {
  uibus.emit("tile:navigate", { id, action });
}

// ---------- Hotkeys (global) ----------
type HotkeyOption = {
  enabled?: boolean;
  // map of keys to commands; example: { "/": "search.open", "n": "tile.new", "v": "view.toggle" }
  map?: Record<string, string>;
};

let hotkeysAttached = false;
let hotkeyMap: Record<string, string> = {
  "/": "search.open",
  "n": "tile.new",
  "v": "view.toggle",
};

export function configureHotkeys(opts: HotkeyOption = {}) {
  if (opts.map) hotkeyMap = { ...hotkeyMap, ...opts.map };
  if (opts.enabled === false) {
    detachHotkeys();
    return;
  }
  attachHotkeys();
}

function normalizeKey(e: KeyboardEvent): string {
  // Basic single-key support; extend to combos if needed (e.g., ctrl+k)
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
  return k;
}

function onKeydown(e: KeyboardEvent) {
  // ignore when typing in inputs/textareas/contenteditable
  const t = e.target as HTMLElement | null;
  const tag = t?.tagName?.toLowerCase();
  const isTyping = tag === "input" || tag === "textarea" || (t && t.isContentEditable);
  // allow "/" to open search even in empty inputs? Keep simple: ignore while typing.
  if (isTyping) return;

  const key = normalizeKey(e);
  const cmd = hotkeyMap[key];
  uibus.emit("hotkey", { key, rawEvent: e });
  if (!cmd) return;

  // prevent default for our mapped keys
  e.preventDefault();
  uibus.emit("command", { id: cmd, args: {} });

  // built-in reactions for common commands (optional; keep symmetrical)
  switch (cmd) {
    case "view.toggle":
      toggleViewMode();
      break;
    case "tile.new":
      // Up to host; we also emit a navigation intent to "admin" -> New Tile tab if you want:
      navigateTile("admin", "open");
      break;
    case "search.open":
      // host page listens and opens its Command Palette / Search
      break;
  }
}

function attachHotkeys() {
  if (hotkeysAttached) return;
  if (typeof window === "undefined") return;
  window.addEventListener("keydown", onKeydown);
  hotkeysAttached = true;
}

function detachHotkeys() {
  if (!hotkeysAttached) return;
  if (typeof window === "undefined") return;
  window.removeEventListener("keydown", onKeydown);
  hotkeysAttached = false;
}

// ---------- Init (load prefs, announce) ----------
(function init() {
  // Kick a 'prefs:loaded' so hosts can hydrate UI immediately.
  if (typeof window !== "undefined") {
    // reflect theme if set
    if (_prefs.theme) {
      document.documentElement.dataset.theme = _prefs.theme;
      if (_prefs.theme === "dark") document.documentElement.classList.add("dark");
    }
  }
  queueMicrotask(() => uibus.emit("prefs:loaded", _prefs));
})();

// ---------- Convenience helpers for feature modules ----------
export function setDensity(density: UiDensity) { setPrefs({ density }) }
export function setLastTab(tab: string) { setPrefs({ lastTab: tab }) }
