import { useEffect, useRef, useState, type ReactNode } from "react";
import { NAME, role } from "../../../data/profile";
import { projectsIn } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { Stage } from "../kit";
import { Hold, Page, short, what } from "../shared-b/chrome";
import { Moment } from "../shared-b/moment";
import { useOpen } from "../shared-b/open";
import { Panel } from "../shared-b/panel";
import { About, AllProjects, Contact, Experience, Now, Skills } from "../shared-b/rest";
import type { BoardApi } from "./scene";
import still from "./moment.webp";
import "./style.css";

/** The height in the chip's picture at which its line comes in; moment.ts holds the camera to it. */
const LINE = 0.74;
const [first, ...others] = NAME.split(" ");

/** The sections under the board, with one trace down their left side: a 45 degree step at each, and at the
 *  end it runs into a chip. */
function Trace({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const [path, setPath] = useState("");
  useEffect(() => {
    const el = box.current!;
    let end = 1;
    const route = () => {
      const top = el.getBoundingClientRect().top;
      const marks = Array.from(el.querySelectorAll(".rs h2"), (h) => h.getBoundingClientRect()).filter((r) => r.height > 2);
      let x = 6.5, d = `M${x} 0`;
      marks.forEach((r, i) => {
        const to = i % 2 ? 6.5 : 18.5, y = r.top - top + r.height / 2;
        d += `V${y - 6}L${to} ${y + 6}`;
        x = to;
      });
      const chip = el.querySelector(".moment")!.getBoundingClientRect();
      end = Math.round(chip.top - top + chip.height * LINE) + 0.5;
      setPath(`${d}V${end - 12}L${x + 12} ${end}H${chip.left - el.getBoundingClientRect().left + chip.width * 0.16}`);
    };
    const draw = () => {
      const r = el.getBoundingClientRect();
      const seen = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : (window.innerHeight * 0.8 - r.top) / end;
      line.current!.style.strokeDashoffset = String(1 - Math.min(1, Math.max(0, seen)));
    };
    const size = new ResizeObserver(() => (route(), draw()));
    size.observe(el);
    window.addEventListener("scroll", draw, { passive: true });
    return () => {
      size.disconnect();
      window.removeEventListener("scroll", draw);
    };
  }, []);
  return (
    <div ref={box} className="trace">
      <svg aria-hidden="true">
        <path ref={line} d={path} pathLength={1} />
      </svg>
      {children}
    </div>
  );
}

export default function Board() {
  const { lang, t } = useLang();
  const projects = projectsIn(lang);
  const api = useRef<BoardApi | null>(null);
  const row = useRef<HTMLUListElement>(null);
  const [on, setOn] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [layer, setLayer] = useState(0);
  const { open, go, back } = useOpen();
  const index = projects.findIndex((p) => p.slug === open);

  useEffect(() => {
    if (ready) void api.current?.open(index < 0 ? null : index, layer);
  }, [index, layer, ready]);
  const enter = (i: number) => {
    const next = (i + projects.length) % projects.length;
    setLayer(0);
    hover(null);
    go(projects[next].slug, { across: index >= 0, from: row.current!.querySelectorAll("a")[next] });
  };
  const hover = (i: number | null) => {
    setOn(i);
    api.current?.hover(i);
  };
  return (
    <Page
      id="n08"
      first={
        <section id="work" className="board" data-open={index >= 0 || undefined} aria-label={t("Projects", "Proyek")}>
          <Stage scene={() => import("./scene")} apiRef={api} onReady={() => setReady(true)} className="stage hb-open" fallback={<Hold className="hold" image={still} />}>
            <div className="frame" data-frame />
            <div className="hb-openframe" data-open-frame />
            <div
              className="touch"
              style={{ cursor: on === null ? undefined : "pointer" }}
              onPointerMove={(e) => {
                if (e.pointerType !== "mouse") return;
                const hit = api.current?.at(e) ?? null;
                if (hit !== on) hover(hit);
              }}
              onPointerLeave={() => hover(null)}
              onClick={(e) => {
                const hit = api.current?.at(e);
                if (hit != null) row.current?.querySelectorAll("a")[hit].click();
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
              <Panel project={projects[index]} layer={layer} onLayer={setLayer} onStep={(by) => enter(index + by)} onBack={back} back={t("Back to the board", "Kembali ke papan")} inline />
            )}
          </Stage>
          <div className="strip">
            <ul ref={row}>
              {projects.map((p, i) => (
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
          </div>
        </section>
      }
    >
      <Trace>
        <AllProjects />
        <Now />
        <About />
        <Experience />
        <Skills />
        <Contact aside={<Moment className="last" scene={() => import("./moment")} still={still} />} />
      </Trace>
    </Page>
  );
}
