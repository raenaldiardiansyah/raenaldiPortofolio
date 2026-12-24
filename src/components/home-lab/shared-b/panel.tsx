// An open project: what it is, its layers, and the way back. Each option gives it its own look.
import { useEffect, useRef, type KeyboardEvent } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import type { Project } from "../../../data/projects";
import { STATUS } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { ExternalLink } from "../../site-layout";
import { LAYERS } from "./layers";

export const when = (p: Project, t: (en: string, id: string) => string) => p.timeline.replace(" — ", t(" to ", " sampai "));

export function Panel({ project: p, layer, onLayer, onStep, onBack, back, inline = false, tabKeys = false }: {
  project: Project;
  layer: number;
  onLayer: (i: number) => void;
  /** To the neighbour: -1 or 1. */
  onStep: (by: number) => void;
  onBack: () => void;
  back: string;
  /** The layer's line stands under its own tab instead of under the row. */
  inline?: boolean;
  /** Left and right turn the layers, up and down the projects; otherwise left and right turn the projects. */
  tabKeys?: boolean;
}) {
  const { lang, t } = useLang();
  const title = useRef<HTMLHeadingElement>(null);
  const layers = LAYERS[p.slug];
  useEffect(() => title.current?.focus({ preventScroll: true }), [p.slug]);
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    const across = e.key === "ArrowRight" || e.key === "ArrowLeft";
    if (!tabKeys && !across) return;
    e.preventDefault();
    e.stopPropagation();
    if (tabKeys && across) onLayer((layer + by + layers.length) % layers.length);
    else onStep(by);
  };
  const line = (
    <p key={`${p.slug}${layer}`} className="hb-line" aria-live="polite">
      {layers[layer].line(p)}
    </p>
  );
  return (
    <div className="hb-panel" onKeyDown={keys}>
      <div className="hb-ways">
        <button type="button" className="hb-back" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
          {back}
        </button>
        <span className="hb-steps">
          <button type="button" aria-label={t("Previous project", "Proyek sebelumnya")} onClick={() => onStep(-1)}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <button type="button" aria-label={t("Next project", "Proyek berikutnya")} onClick={() => onStep(1)}>
            <ChevronRight aria-hidden="true" />
          </button>
        </span>
      </div>
      <div key={p.slug} className="hb-about">
        <h2 ref={title} tabIndex={-1}>
          {p.title}
        </h2>
        <p className="hb-sum">{p.summary}</p>
        <ul className="hb-tabs" aria-label={t("Look at", "Lihat")}>
          {layers.map((l, i) => (
            <li key={l.name.en}>
              <button type="button" aria-pressed={i === layer} onClick={() => onLayer(i)}>
                {l.name[lang]}
              </button>
              {inline && i === layer && line}
            </li>
          ))}
        </ul>
        {!inline && line}
        <p className="hb-meta">
          {p.role}
          <br />
          {t(p.status, STATUS[p.status])}, {when(p, t)}
          <br />
          {p.cvContext ?? p.context}
        </p>
        <p className="hb-meta">{p.stack.join(", ")}</p>
        <div className="hb-links">
          <a className="hb-go" href={`/work/${p.slug}`}>
            {t("Open project", "Buka proyek")}
          </a>
          {p.links.map((l) => (
            <ExternalLink key={l.href} href={l.href}>
              {l.label}
            </ExternalLink>
          ))}
        </div>
      </div>
    </div>
  );
}
