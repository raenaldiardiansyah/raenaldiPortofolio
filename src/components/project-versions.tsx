import { useRef, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import type { PartGroup, ProjectVersion } from "../data/projects";
import { useLang } from "../lib/lang";
import ModelViewer, { type ModelId } from "./model-viewer";

// Versions with a 3D model of their own, by version id.
const MODELS: Record<string, ModelId | undefined> = {
  "line-follower": "mini-agv-line-follower",
  "remote-control": "mini-agv-remote-control",
};

const GROUPS: Record<PartGroup, { en: string; id: string }> = {
  power: { en: "Power", id: "Daya" },
  controller: { en: "Controller", id: "Kontroler" },
  drive: { en: "Drive", id: "Penggerak" },
  sensing: { en: "Sensors", id: "Sensor" },
  interface: { en: "On the vehicle", id: "Di kendaraan" },
};

// The project's own image is this version's dashboard, so it shows only in this version's tab.
const DASHBOARD_VERSION = "line-follower";

type Image = { src: string; alt: string; caption: string; width: number; height: number };
type Select = { versions: ProjectVersion[]; active: string; onSelect: (id: string) => void };

/** One row of version tabs. `id` keeps two rows on a page apart; both rows share the selected version. */
function VersionTabs({ versions, active, onSelect, id }: Select & { id: string }) {
  const { lang, t } = useLang();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (versions.findIndex((x) => x.id === active) + step + versions.length) % versions.length;
    onSelect(versions[next].id);
    tabs.current[next]?.focus();
  };

  // One version needs no tabs.
  if (versions.length < 2) return null;
  return (
    <div
      role="tablist"
      aria-label={t("Versions", "Versi")}
      onKeyDown={onKey}
      className="inline-grid grid-flow-col auto-cols-fr border"
    >
      {versions.map((x, i) => {
        const on = x.id === active;
        return (
          <button
            key={x.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            id={`${id}-tab-${x.id}`}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={`${id}-panel`}
            tabIndex={on ? 0 : -1}
            onClick={() => onSelect(x.id)}
            className={`relative h-11 cursor-pointer px-5 text-sm transition-colors duration-150 ${
              on ? "text-background" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {on && (
              <motion.span
                layoutId={`${id}-tab`}
                aria-hidden="true"
                className="absolute inset-0 bg-foreground"
                transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
              />
            )}
            <span className="relative">{x.name[lang]}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The 3D model of the selected version, with its own tabs, for the top of the page. */
export function VersionModel({ versions, active, onSelect }: Select) {
  const { t } = useLang();
  const v = versions.find((x) => x.id === active) ?? versions[0];
  const model = MODELS[v.id];
  if (!versions.some((x) => MODELS[x.id])) return null;

  return (
    <div>
      <VersionTabs versions={versions} active={v.id} onSelect={onSelect} id="model" />
      <div id="model-panel" role={versions.length > 1 ? "tabpanel" : undefined} aria-labelledby={versions.length > 1 ? `model-tab-${v.id}` : undefined} className={versions.length > 1 ? "mt-4" : undefined}>
        {model && (
          <ModelViewer key={v.id} model={model} label={t(`${v.name.en} version in 3D`, `Versi ${v.name.id.toLowerCase()} dalam 3D`)} />
        )}
      </div>
    </div>
  );
}

/** Tabs between the hardware versions of a project: a short summary, the schematic, and its parts by block. */
export function ProjectVersions({ versions, active, onSelect, image }: Select & { image?: Image }) {
  const { lang, t } = useLang();
  const v = versions.find((x) => x.id === active) ?? versions[0];

  const groups = (Object.keys(GROUPS) as PartGroup[])
    .map((g) => ({ g, parts: v.parts.filter((p) => p.group === g) }))
    .filter((x) => x.parts.length > 0);

  return (
    <div>
      <VersionTabs versions={versions} active={v.id} onSelect={onSelect} id="version" />

      <div id="version-panel" role={versions.length > 1 ? "tabpanel" : undefined} aria-labelledby={versions.length > 1 ? `version-tab-${v.id}` : undefined} className={versions.length > 1 ? "mt-6" : undefined}>
        <p className="max-w-2xl">{v.summary[lang]}</p>

        <figure className="mt-6">
          <a href={v.schematic.src} target="_blank" rel="noreferrer" className="block">
            <img
              src={v.schematic.src}
              alt={v.schematic.alt[lang]}
              width={v.schematic.width}
              height={v.schematic.height}
              loading="lazy"
              className="w-full border bg-white"
            />
          </a>
          <figcaption className="mt-3 text-sm text-muted-foreground">
            {t("Schematic in KiCad. Open the image to zoom in.", "Skema di KiCad. Buka gambarnya untuk memperbesar.")}
          </figcaption>
        </figure>

        {image && (versions.length === 1 || v.id === DASHBOARD_VERSION) && (
          <figure className="mt-8">
            <img
              src={image.src}
              alt={image.alt}
              width={image.width}
              height={image.height}
              loading="lazy"
              className="w-full border bg-card"
            />
            <figcaption className="mt-3 max-w-xl text-sm text-muted-foreground">{image.caption}</figcaption>
          </figure>
        )}

        <h3 className="mt-10 text-lg font-medium">{t("Components", "Komponen")}</h3>
        <div className="mt-4 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {groups.map(({ g, parts }) => (
            <section key={g}>
              <h4 className="label">{GROUPS[g][lang]}</h4>
              <ul className="mt-2 border-t">
                {parts.map((p) => (
                  <li key={p.refs} className="border-b py-3">
                    <p className="font-medium">{p.part}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      <span className="tabular-nums">{p.refs}</span> <span className="dot">·</span> {p.role[lang]}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
