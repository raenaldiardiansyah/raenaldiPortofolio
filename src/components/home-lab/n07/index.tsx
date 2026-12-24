import { useEffect, useRef, useState } from "react";
import { NAME, role } from "../../../data/profile";
import { projectsIn } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { Stage } from "../kit";
import { Hold, Page, short, what } from "../shared-b/chrome";
import { Moment } from "../shared-b/moment";
import { useOpen } from "../shared-b/open";
import { Panel } from "../shared-b/panel";
import { About, AllProjects, Contact, Experience, Now, Skills } from "../shared-b/rest";
import type { BenchApi } from "./scene";
import still from "./moment.webp";
import opening from "./opening.webp";
import "./style.css";

/** The names in the order in which their things stand on the wide bench, left to right. */
const ORDER = [2, 3, 7, 1, 4, 5, 0, 6];
const [first, ...others] = NAME.split(" ");

export default function Bench() {
  const { lang, t } = useLang();
  const projects = projectsIn(lang);
  const api = useRef<BenchApi | null>(null);
  const row = useRef<HTMLUListElement>(null);
  const [on, setOn] = useState<number | null>(null);
  const [order] = useState(() => (window.innerWidth < 1024 ? projects.map((_, i) => i) : ORDER));
  const [ready, setReady] = useState(false);
  const [layer, setLayer] = useState(0);
  const drag = useRef<{ x: number; far: number } | null>(null);
  const { open, go, back } = useOpen();
  const index = projects.findIndex((p) => p.slug === open);

  useEffect(() => {
    if (ready) void api.current?.open(index < 0 ? null : index, layer);
  }, [index, layer, ready]);
  const enter = (i: number) => {
    const next = (i + projects.length) % projects.length;
    setLayer(0);
    hover(null);
    go(projects[next].slug, { across: index >= 0, from: row.current!.querySelectorAll("a")[order.indexOf(next)] });
  };
  const hover = (i: number | null) => {
    setOn(i);
    api.current?.hover(i);
  };
  return (
    <Page
      id="n07"
      first={
        <section id="work" className="bench" data-open={index >= 0 || undefined} aria-label={t("Projects", "Proyek")}>
          <Stage scene={() => import("./scene")} apiRef={api} onReady={() => setReady(true)} className="stage hb-open" fallback={<Hold className="hold" image={opening} />}>
            <div className="frame" data-frame />
            <div className="hb-openframe" data-open-frame />
            <div
              className="touch"
              style={{ cursor: on === null ? undefined : "pointer" }}
              onPointerDown={(e) => {
                drag.current = { x: e.clientX, far: 0 };
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (index >= 0 && d && e.buttons) {
                  api.current?.turn((e.clientX - d.x) * 0.12);
                  d.far += Math.abs(e.clientX - d.x);
                  d.x = e.clientX;
                  return;
                }
                if (e.pointerType !== "mouse") return;
                const hit = api.current?.at(e) ?? null;
                if (hit !== on && index < 0) hover(hit);
              }}
              onPointerLeave={() => hover(null)}
              onClick={(e) => {
                if ((drag.current?.far ?? 0) > 6) return;
                const hit = api.current?.at(e);
                if (index >= 0) return hit == null ? back() : undefined;
                if (hit != null) row.current?.querySelectorAll("a")[order.indexOf(hit)].click();
              }}
            />
            <div className="name">
              <h1>
                <span>{first}</span> <span>{others.join(" ")}</span>
              </h1>
              <p>{role[lang]}</p>
              <p className="what">{what(lang)}</p>
            </div>
            {index >= 0 && <div className="hb-melt" />}
            {index >= 0 && (
              <Panel project={projects[index]} layer={layer} onLayer={setLayer} onStep={(by) => enter(index + by)} onBack={back} back={t("Back to the bench", "Kembali ke meja")} inline />
            )}
          </Stage>
          <ul ref={row} className="names">
            {order.map((i) => [projects[i], i] as const).map(([p, i]) => (
              <li key={p.slug}>
                <a
                  href={`/work/${p.slug}`}
                  onClick={(e) => {
                    // Without 3D, or opened in a new tab, it is an ordinary link.
                    if (!ready || e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    enter(i);
                  }}
                  data-on={on === i || undefined} onPointerEnter={() => hover(i)} onPointerLeave={() => hover(null)} onFocus={() => hover(i)} onBlur={() => hover(null)}>
                  {short(p.title)}
                </a>
              </li>
            ))}
          </ul>
        </section>
      }
    >
      <AllProjects />
      <Now />
      <About />
      <Experience />
      <Skills aside={<Moment className="edge" scene={() => import("./moment")} still={still} />} />
      <Contact />
    </Page>
  );
}
