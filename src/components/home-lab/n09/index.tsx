import { useEffect, useRef, useState } from "react";
import { NAME, role } from "../../../data/profile";
import { projectsIn, STATUS } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { Stage } from "../kit";
import { Hold, Page, short, what } from "../shared-b/chrome";
import { Moment } from "../shared-b/moment";
import { useOpen } from "../shared-b/open";
import { Panel, when } from "../shared-b/panel";
import { About, AllProjects, Contact, Experience, Skills } from "../shared-b/rest";
import type { FilmApi } from "./scene";
import still from "./moment.webp";
import opening from "./opening.webp";
import { ARRIVE, STEP, STOPS } from "./stops";
import "./style.css";

const words = NAME.split(" ");
const LAST = STOPS.length - 1;

export default function Film() {
  const { lang, t } = useLang();
  const projects = projectsIn(lang);
  const amr = projects[0];
  const other = projects.filter((p) => p.status === "In development")[1];
  const film = useRef<HTMLElement>(null);
  const api = useRef<FilmApi | null>(null);
  const { open, go, back } = useOpen();
  const [layer, setLayer] = useState(0);
  const [dark, setDark] = useState(false);
  const [on, setOn] = useState<number | null>(null);
  const index = projects.findIndex((p) => p.slug === open);

  useEffect(() => {
    void api.current?.open(index < 0 ? null : index, layer);
  }, [index, layer]);
  useEffect(() => {
    const el = film.current!;
    const night = (e: Event) => setDark((e as CustomEvent<boolean>).detail);
    el.addEventListener("night", night);
    el.addEventListener("leave", back);
    return () => {
      el.removeEventListener("night", night);
      el.removeEventListener("leave", back);
    };
  }, [back]);

  const show = (i: number, across = false) => {
    setLayer(0);
    setOn(null);
    api.current?.hover(null);
    const next = (i + projects.length) % projects.length;
    go(projects[next].slug, { across, from: film.current!.querySelectorAll<HTMLElement>("[data-name]")[next] });
  };
  const hover = (i: number | null) => {
    if (i === on) return;
    setOn(i);
    api.current?.hover(i);
  };

  return (
    <Page
      id="n09"
      dark={dark}
      first={
        <section ref={film} className="film" data-open={index >= 0 || undefined} style={{ height: `${100 + (LAST * STEP + ARRIVE) * 100 + 30}svh` }}>
          <div id="work" className="arrive" style={{ top: `${(LAST * STEP + ARRIVE) * 100 + 4}svh` }} />
          <Stage scene={() => import("./scene")} apiRef={api} className="screen" fallback={<Hold className="hold" image={opening} />}>
            <div className="melt" />
            <div className="pins" data-pins="left" />
            <div className="pins" data-pins="right" />
            <div className="openframe" data-open-frame />
            <div
              className="touch"
              style={{ cursor: on === null ? undefined : "pointer" }}
              onPointerMove={(e) => e.pointerType === "mouse" && hover(api.current?.at(e) ?? null)}
              onPointerLeave={() => hover(null)}
              onClick={(e) => {
                const hit = api.current?.at(e);
                if (hit != null) show(hit);
              }}
            />
            <div className="opening" data-stop>
              <h1>
                {words.map((w, i) => (
                  <span key={w}>
                    {w}
                    {i < words.length - 1 && " "}
                  </span>
                ))}
              </h1>
              <div className="under">
                <p>
                  <b>{what(lang)}</b> {role[lang]}
                </p>
                <p className="ways">
                  <a href="#work">{t("Go to projects", "Langsung ke proyek")}</a>
                  <span className="scroll">
                    {t("Scroll", "Gulir")}
                    <i aria-hidden="true" />
                  </span>
                </p>
              </div>
            </div>
            {STOPS.map((stop) => {
              if (!stop) return null;
              if ("lineup" in stop)
                return (
                  <div key="lineup" className="lineup" data-stop>
                    <h2>{t("Eight projects", "Delapan proyek")}</h2>
                    <ul>
                      {projects.map((p, i) => (
                        <li key={p.slug}>
                          <button type="button" data-name data-on={on === i || undefined} onClick={() => show(i)} onPointerEnter={() => hover(i)} onPointerLeave={() => hover(null)} onFocus={() => hover(i)} onBlur={() => hover(null)}>
                            {short(p.title)}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              if ("now" in stop)
                return (
                  <div key="now" className="words now" data-side={stop.side} data-stop>
                    <h2>{t("Now", "Sekarang")}</h2>
                    <p className="ink">
                      <a href={`/work/${amr.slug}`}>{amr.title}</a>
                      <br />
                      {t(amr.status, STATUS[amr.status])}, {when(amr, t)}
                    </p>
                    <ol>
                      {amr.log!.slice(0, 3).map((l) => (
                        <li key={l.text}>
                          <span>{l.date}</span> {l.text}
                        </li>
                      ))}
                    </ol>
                    <p className="ink">
                      <a href={`/work/${other.slug}`}>{other.title}</a>, {t(other.status, STATUS[other.status]).toLowerCase()}
                    </p>
                  </div>
                );
              return (
                <div key={stop.title.en} className="words" data-side={stop.side} data-stop>
                  <h2>{stop.title[lang]}</h2>
                  <p>{amr.highlights[stop.highlight]}</p>
                </div>
              );
            })}
            {index >= 0 && (
              <Panel project={projects[index]} layer={layer} onLayer={setLayer} onStep={(by) => show(index + by, true)} onBack={back} back={t("All eight", "Kedelapan proyek")} tabKeys />
            )}
          </Stage>
        </section>
      }
    >
      <AllProjects />
      <figure className="macro">
        <Moment className="close" scene={() => import("./moment")} still={still} />
        <figcaption>{t("The robot's controller PCB, STM32F407", "PCB pengendali robot, STM32F407")}</figcaption>
      </figure>
      <About />
      <Experience />
      <Skills />
      <Contact />
    </Page>
  );
}
