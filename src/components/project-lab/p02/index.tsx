import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "wouter";
import type { Project } from "../../../data/projects";
import type { StoryProps } from "../../../pages/Project";
import { useLang } from "../../../lib/lang";
import { ProjectVersions } from "../../../components/project-versions";
import "./style.css";

// Keyed by project, so the next one starts with its own drawers: the overview and "My part" open.
export default function P02(props: StoryProps) {
  return <Drawers key={props.p.slug} {...props} />;
}

function Drawers({ p, version, onVersion, previous, next, to }: StoryProps) {
  const { lang, t } = useLang();
  const [open, setOpen] = useState<string[]>(["overview", "part"]);
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  /** The overview goes its own way; of the others one is open at a time. */
  const toggle = (id: string) => {
    if (open.includes(id)) return setOpen(open.filter((x) => x !== id));
    setOpen([...open.filter((x) => id === "overview" || x === "overview"), id]);
    // The one above has closed by then: bring this one back if it slid away under the header.
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => root.current?.querySelector(`[data-id="${id}"] h2`)?.scrollIntoView({ block: "nearest" }), 320);
  };
  const drawer = (id: string, title: string, hint: string, children: ReactNode) => {
    const on = open.includes(id);
    return (
      <section className={on ? "drawer on" : "drawer"} data-id={id}>
        <h2>
          <button type="button" className="row" aria-expanded={on} aria-controls={`p02-${id}`} onClick={() => toggle(id)}>
            <span className="name">{title}</span>
            <span className="hint">{hint}</span>
            <span className="sign" aria-hidden="true" />
          </button>
        </h2>
        <div className="fold" id={`p02-${id}`} inert={!on}>
          <div className="clip">
            <div className="in">{children}</div>
          </div>
        </div>
      </section>
    );
  };
  const facts = [
    [t("Role", "Peran"), p.role],
    [t("Context", "Konteks"), p.context],
    [t("Timeline", "Waktu"), p.timeline],
  ];
  const months = Array.from(new Set(p.log?.map((e) => e.date)));
  const door = (side: "previous" | "next", label: string, other: Project) => (
    <Link href={to(other.slug)} className={`door ${side}`}>
      <span className="arrow" aria-hidden="true">{side === "next" ? "→" : "←"}</span>
      <span className="label">{label}</span>
      <b>{other.title}</b>
    </Link>
  );

  return (
    <div className="p02" ref={root}>
      {drawer("overview", t("Overview", "Ringkasan"), p.overview[0],
        <div className={p.overview.length > 1 ? "overview two" : "overview"}>
          {p.overview.map((x) => <p key={x}>{x}</p>)}
        </div>,
      )}
      {drawer("part", t("My part", "Bagian saya"), p.role,
        <dl className="facts">
          {facts.map(([term, detail]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
          <div className="stack">
            <dt>{t("Stack", "Teknologi")}</dt>
            <dd>
              <ul>{p.stack.map((s) => <li key={s}>{s}</li>)}</ul>
            </dd>
          </div>
        </dl>,
      )}
      {drawer("highlights", t("Highlights", "Sorotan"), p.highlights[0],
        <ul className="highlights">
          {p.highlights.map((h) => <li key={h}>{h}</li>)}
        </ul>,
      )}
      {p.versions &&
        drawer("hardware", t("Hardware", "Perangkat keras"), p.versions.map((v) => v.name[lang]).join(", "),
          <div className="hardware">
            <ProjectVersions versions={p.versions} active={version} onSelect={onVersion} image={p.image} />
          </div>,
        )}
      {p.log &&
        drawer("log", t("Progress log", "Catatan kemajuan"), `${p.log[0].date}: ${p.log[0].text}`,
          <ol className="log">
            {months.map((date) => (
              <li key={date}>
                <h3>{date}</h3>
                <ul>
                  {p.log!.filter((e) => e.date === date).map((e) => <li key={e.text}>{e.text}</li>)}
                </ul>
              </li>
            ))}
          </ol>,
        )}
      <nav aria-label={t("More projects", "Proyek lain")}>
        {previous && door("previous", t("Previous project", "Proyek sebelumnya"), previous)}
        {next && door("next", t("Next project", "Proyek berikutnya"), next)}
      </nav>
    </div>
  );
}
