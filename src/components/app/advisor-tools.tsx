"use client";

import * as React from "react";
import { Keyboard, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { THEME_KEY as KEY } from "./theme-script";

function readTheme(): "dark" | "light" {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}
const subscribe = (cb: () => void) => {
  window.addEventListener("uv-theme", cb);
  return () => window.removeEventListener("uv-theme", cb);
};

export function ThemeToggle() {
  const theme = React.useSyncExternalStore(subscribe, readTheme, () => "light" as const);
  const toggle = React.useCallback(() => {
    const next = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* soukromé okno */
    }
    if (next === "dark") document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    window.dispatchEvent(new Event("uv-theme"));
  }, [theme]);
  useHotkeys({ d: toggle });
  return (
    <Button variant="ghost" size="sm" onClick={toggle} aria-pressed={theme === "dark"}>
      {theme === "dark" ? <Sun aria-hidden /> : <Moon aria-hidden />}
      {theme === "dark" ? "Světlý režim" : "Tmavý režim"}
    </Button>
  );
}

function typing(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

/** Jednoduché klávesové zkratky (ignorují psaní do polí a kombinace s Ctrl/Cmd/Alt). */
export function useHotkeys(map: Record<string, () => void>) {
  const ref = React.useRef(map);
  React.useEffect(() => {
    ref.current = map;
  });
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (document.querySelector('[role="dialog"]') && e.key !== "?") return;
      const fn = ref.current[e.key];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export function ShortcutsHelp({ shortcuts }: { shortcuts: Array<[string, string]> }) {
  const [open, setOpen] = React.useState(false);
  useHotkeys({ "?": () => setOpen((o) => !o) });
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} aria-keyshortcuts="?">
        <Keyboard aria-hidden />
        Zkratky
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Klávesové zkratky</DialogTitle>
            <DialogDescription>Fungují, když nepíšete do pole.</DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            {shortcuts.map(([key, label]) => (
              <React.Fragment key={key}>
                <dt>
                  <kbd className="rounded-xs border border-border-strong bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                    {key}
                  </kbd>
                </dt>
                <dd className="text-foreground">{label}</dd>
              </React.Fragment>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </>
  );
}
