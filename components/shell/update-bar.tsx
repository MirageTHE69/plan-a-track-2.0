"use client";

import { RefreshCw, X } from "lucide-react";
import * as React from "react";

/** How often an open page asks whether a new release is live, and never more than this after coming back to it. */
const EVERY = 5 * 60 * 1000;

/**
 * A bar across the top when a new release of the app has gone live while this page was open: the page still runs the
 * old code and holds the data it loaded, so "Update now" reloads it (signed in still) to get both fresh.
 * Not on print pages, which the PDF maker opens.
 */
export function UpdateBar() {
  const [loaded, setLoaded] = React.useState<string>();
  const [fresh, setFresh] = React.useState<string>();
  const [hidden, setHidden] = React.useState<string>();
  const last = React.useRef(0);

  React.useEffect(() => {
    // Print pages (opened by the PDF maker) never ask, so the bar never shows there. The path is read here, in the
    // browser, rather than with usePathname, which would hold up prerendering of every page under this one.
    if (window.location.pathname.startsWith("/print")) return;
    let alive = true;
    const check = async () => {
      if (Date.now() - last.current < 30_000) return;
      last.current = Date.now();
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { version } = (await res.json()) as { version: string };
        if (!alive || !version) return;
        setLoaded((v) => v ?? version);
        setFresh(version);
      } catch {
        // Offline or the server is restarting: ask again later.
      }
    };
    void check();
    const timer = window.setInterval(check, EVERY);
    const onShow = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, []);

  if (!loaded || !fresh || fresh === loaded || hidden === fresh) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[100] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-primary px-4 py-2 text-sm text-primary-fg shadow-lg print:hidden">
      <RefreshCw className="size-4 shrink-0" strokeWidth={2} />
      <span className="font-medium">A new update of Plan A Track is ready.</span>
      <span className="opacity-90">Save what you are typing, then update to get the latest features and menu.</span>
      <button type="button" onClick={() => window.location.reload()} className="rounded-full bg-primary-fg px-3 py-1 text-xs font-semibold text-primary hover:opacity-90">Update now</button>
      <button type="button" onClick={() => setHidden(fresh)} aria-label="Remind me later" title="Remind me later" className="grid size-7 place-items-center rounded-full hover:bg-primary-fg/15"><X className="size-4" strokeWidth={2} /></button>
    </div>
  );
}
