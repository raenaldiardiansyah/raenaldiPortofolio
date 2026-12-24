// Which project is open. Kept in the browser's history, so Back, Escape and the page's own Back button do the same thing.
import { useCallback, useEffect, useRef, useState } from "react";

/** `open` is null or a name. `go` opens (or goes across to) one; `back` closes, one level at a time. */
export function useOpen() {
  const [open, set] = useState<string | null>(null);
  const levels = useRef(0);
  const opener = useRef<HTMLElement | null>(null);
  const go = useCallback((name: string, { across = false, from }: { across?: boolean; from?: HTMLElement | null } = {}) => {
    if (levels.current === 0) opener.current = from ?? (document.activeElement as HTMLElement | null);
    if (across && levels.current) history.replaceState({ ...history.state, lab: name }, "");
    else {
      history.pushState({ lab: name }, "");
      levels.current++;
    }
    set(name);
  }, []);
  const back = useCallback(() => {
    if (levels.current) history.back();
  }, []);
  useEffect(() => {
    const popped = (e: PopStateEvent) => {
      const name = (e.state?.lab as string | undefined) ?? null;
      if (!levels.current && !name) return;
      levels.current = name ? Math.max(1, levels.current - 1) : 0;
      set(name);
      if (!name) requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && levels.current && !document.querySelector("[role=dialog]")) history.back();
    };
    window.addEventListener("popstate", popped);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("popstate", popped);
      window.removeEventListener("keydown", key);
    };
  }, []);
  return { open, go, back };
}
