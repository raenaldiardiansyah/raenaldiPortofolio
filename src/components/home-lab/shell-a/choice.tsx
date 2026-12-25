// Choosing a project, the same way in n01 to n05: one open slug, one history entry, Esc and the arrow keys, focus that
// goes to the project's heading and back to its entry.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { STATUS } from "../../../data/projects.id";
import type { Project } from "../../../data/projects";
import { useLang } from "../../../lib/lang";
import { ExternalLink } from "../../site-layout";

/** Kept with the entry in the browser's history, so Back from a project's page finds the home page as it was left. */
interface Left {
  /** The open project, the one chosen but not opened, and how far the page was scrolled. */
  lab?: string;
  pick?: string;
  y?: number;
}
const left = (): Left => history.state ?? {};
const note = (more: Left) => history.replaceState({ ...history.state, ...more }, "");

export function useChoice(slugs: string[]) {
  const [open, setOpen] = useState<string | null>(() => slugs.find((s) => s === left().lab) ?? null);
  const [picked] = useState(() => slugs.find((s) => s === left().pick) ?? null);
  const now = useRef(open);
  now.current = open;
  const area = useRef<HTMLElement>(null);
  const refocus = useRef(true);

  useLayoutEffect(() => {
    const { y } = left();
    // A first visit, perhaps by a link from a project's page to a part of this one (/#work).
    const part = y === undefined && document.getElementById(location.hash.slice(1));
    if (y === undefined && !part) return;
    const go = () => (part ? part.scrollIntoView({ behavior: "instant" }) : window.scrollTo({ top: y, behavior: "instant" }));
    go();
    const frame = requestAnimationFrame(go); // once more after the browser's own try
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    let later = 0;
    const onScroll = () => {
      clearTimeout(later);
      later = window.setTimeout(() => note({ y: window.scrollY }), 150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(later);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  useEffect(() => {
    const onPop = () => {
      const was = now.current;
      const { lab } = left();
      if (lab) return setOpen(slugs.find((s) => s === lab) ?? null);
      if (!was) return;
      setOpen(null);
      history.scrollRestoration = "auto";
      if (refocus.current) requestAnimationFrame(() => area.current?.querySelector<HTMLElement>(`[data-entry="${was}"]`)?.focus({ preventScroll: true }));
      refocus.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      history.scrollRestoration = "auto";
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const show = useCallback((slug: string) => {
    if (now.current === slug) return;
    if (now.current) note({ lab: slug });
    else {
      // Closing goes one step back in the history, and must not move the page.
      history.scrollRestoration = "manual";
      history.pushState({ ...history.state, lab: slug }, "");
    }
    setOpen(slug);
    requestAnimationFrame(() => requestAnimationFrame(() => area.current?.querySelector<HTMLElement>("[data-heading]")?.focus({ preventScroll: true })));
  }, []);
  /** `quiet` when it closes by itself: focus then stays where it is. */
  const close = useCallback((quiet = false) => {
    if (!now.current) return;
    refocus.current = !quiet;
    history.back();
  }, []);
  const step = useCallback((by: number) => {
    const i = slugs.indexOf(now.current ?? slugs[0]);
    show(slugs[(i + by + slugs.length) % slugs.length]);
  }, [show]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && !document.querySelector("[role=dialog]") && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const onKeyDown = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by || !now.current) return;
    e.preventDefault();
    step(by);
  };
  /** For a list entry that is a link to the project's page: a plain click opens it here, any other click the page. */
  const entry = (slug: string) => ({
    href: `/work/${slug}`,
    "data-entry": slug,
    "aria-current": open === slug || undefined,
    onClick: (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      show(slug);
    },
  });
  /** Remembers a project that is chosen but not opened; `picked` is the one from the last visit. */
  const pick = useCallback((slug: string) => note({ pick: slug }), []);
  return { open, picked, pick, show, close, step, area, onKeyDown, entry };
}

/** "Live, Jul - Sep 2026" */
export function Meta({ p }: { p: Project }) {
  const { t } = useLang();
  return (
    <>
      {t(p.status, STATUS[p.status])} · {p.timeline}
    </>
  );
}

/** The project's own site or source, whichever comes first in its links. */
export function Site({ p }: { p: Project }) {
  const [l] = p.links;
  return l ? <ExternalLink href={l.href}>{l.label}</ExternalLink> : null;
}
