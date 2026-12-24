import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { NAME, role } from "../../../data/profile";
import { STATUS, projectsIn } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { Stage } from "../kit";
import { Hold, Page, short, what } from "../shared-b/chrome";
import { Moment } from "../shared-b/moment";
import { useOpen } from "../shared-b/open";
import { Panel } from "../shared-b/panel";
import { About, AllProjects, Contact, Experience, Now, Skills } from "../shared-b/rest";
import type { SelectApi } from "./scene";
import still from "./moment.webp";
import "./style.css";

const [first, middle, last] = NAME.split(" ");

export default function SelectScreen() {
  const { lang, t } = useLang();
  const projects = projectsIn(lang);
  const n = projects.length;
  const [index, setIndex] = useState(0);
  const [way, setWay] = useState(1);
  // The words change a moment after the choice, so the old ones can leave first.
  const [shown, setShown] = useState(0);
  const [ready, setReady] = useState(false);
  const [auto, setAuto] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [plays] = useState(auto);
  const api = useRef<SelectApi | null>(null);
  const look = useRef<HTMLButtonElement>(null);
  const roster = useRef<HTMLDivElement>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const p = projects[shown];
  const { open, go, back } = useOpen();
  const [layer, setLayer] = useState(0);
  const inside = projects.findIndex((q) => q.slug === open);

  useEffect(() => {
    api.current?.select(index);
    const wait = setTimeout(() => setShown(index), 150);
    return () => clearTimeout(wait);
  }, [index, ready]);

  useEffect(() => {
    if (ready) void api.current?.open(inside < 0 ? null : inside, layer);
  }, [inside, layer, ready]);

  // On a phone the names are a strip that slides: the chosen one stays in sight.
  useEffect(() => {
    const row = roster.current!, name = row.children[index] as HTMLElement;
    row.scrollTo({ left: name.offsetLeft - 20, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [index]);

  const show = (i: number, direction: number) => {
    setWay(direction);
    setIndex(((i % n) + n) % n);
  };
  /** A choice by the reader: the automatic round is over. */
  const choose = (i: number, direction = Math.sign(i - index) || 1) => {
    setAuto(false);
    show(i, direction);
  };
  const enter = (i: number, across = false) => {
    choose(i, across ? Math.sign(i - index) || 1 : 1);
    setLayer(0);
    go(projects[((i % n) + n) % n].slug, { across, from: look.current });
  };
  const up = (e: PointerEvent) => {
    const start = from.current;
    from.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - start.y)) return choose(index - Math.sign(dx), -Math.sign(dx));
    if (Math.abs(dx) > 8) return;
    const hit = api.current?.at(e);
    if (hit === index) enter(index);
    else if (hit != null) choose(hit, (hit - index + n) % n <= n / 2 ? 1 : -1);
  };

  return (
    <Page
      id="n06"
      first={
        <section
          id="work"
          className="select"
          data-open={inside >= 0 || undefined}
          aria-label={t("Projects", "Proyek")}
          onKeyDown={(e) => {
            if (inside >= 0) return;
            if (e.key === "ArrowRight") choose(index + 1, 1);
            if (e.key === "ArrowLeft") choose(index - 1, -1);
          }}
        >
          <Stage
            scene={() => import("./scene")}
            apiRef={api}
            onReady={() => setReady(true)}
            className="stage hb-open"
            fallback={<Hold className="hold" image={still} />}
          >
            <div className="frame" data-frame />
            <div className="soft" />
            <div className="hb-openframe" data-open-frame />
            <div
              className="touch"
              onPointerDown={(e) => {
                from.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerUp={up}
              onPointerMove={(e) => {
                if (e.pointerType !== "mouse") return;
                const hit = api.current?.at(e) ?? null;
                api.current?.hover(hit);
                e.currentTarget.style.cursor = hit != null ? "pointer" : "";
              }}
              onPointerLeave={() => api.current?.hover(null)}
            />
            <div className="name">
              <h1>
                <span>{first}</span> <span>{middle}</span> <span>{last}</span>
              </h1>
              <p>{role[lang]}</p>
              <p className="what">{what(lang)}</p>
            </div>
            <div className="facts" data-leaving={shown !== index || undefined}>
              <div key={shown} className="fact" style={{ "--way": way } as CSSProperties} aria-live={auto ? "off" : "polite"}>
                <h2>{p.title}</h2>
                <p>{p.summary}</p>
                <p className="grey">{p.role}</p>
                <p className="grey">
                  {t(p.status, STATUS[p.status])}, {p.timeline.replace(" — ", t(" to ", " sampai "))}
                </p>
              </div>
              <div className="act">
                <button ref={look} type="button" className="go" onClick={() => enter(index)}>
                  {t("Look inside", "Lihat isinya")}
                </button>
                <button type="button" aria-label={t("Previous project", "Proyek sebelumnya")} onClick={() => choose(index - 1, -1)}>
                  <ChevronLeft aria-hidden="true" />
                </button>
                {plays && (
                  <button type="button" aria-label={auto ? t("Pause", "Jeda") : t("Play", "Putar")} onClick={() => setAuto(!auto)}>
                    {auto ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                  </button>
                )}
                <button type="button" aria-label={t("Next project", "Proyek berikutnya")} onClick={() => choose(index + 1, 1)}>
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="roster" ref={roster}>
              {projects.map((q, i) => (
                <button key={q.slug} type="button" aria-pressed={i === index} onClick={() => choose(i)}>
                  {short(q.title)}
                  {/* The bar is the clock: when it has filled, the next project comes. One full round, then it rests. */}
                  {i === index && (
                    <i
                      key={`${auto}${ready}`}
                      data-run={(auto && ready) || undefined}
                      onAnimationEnd={() => {
                        if (index === n - 1) setAuto(false);
                        show(index + 1, 1);
                      }}
                    />
                  )}
                </button>
              ))}
            </div>
            {inside >= 0 && <div className="hb-melt" />}
            {inside >= 0 && (
              <Panel project={projects[inside]} layer={layer} onLayer={setLayer} onStep={(by) => enter(inside + by, true)} onBack={back} back={t("All projects", "Semua proyek")} tabKeys />
            )}
          </Stage>
        </section>
      }
    >
      <AllProjects />
      <Now aside={<Moment className="stand" scene={() => import("./moment")} still={still} />} />
      <About />
      <Experience />
      <Skills />
      <Contact />
    </Page>
  );
}
