// Home page option 5, Sorot: the robot stands close and in shade; a round light goes over it and opens the shell where it falls.
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Link } from "wouter";
import { projectsIn } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { CvDialog } from "../../cv-dialog";
import { Stage } from "../kit";
import { Meta, Site, useChoice } from "../shell-a/choice";
import { Moment } from "../shell-a/moment";
import { Rest } from "../shell-a/rest";
import { Shell, useLead } from "../shell-a/shell";
import type { Api } from "./scene";
import still from "./still.webp";
import stillEnd from "./still-end.webp";
import stillPhone from "./still-phone.webp";
import "./style.css";

/** What the light stops at, in the order it goes round. The names are the model's own part names. */
const STOPS = [
  { part: "Controller PCB", en: "Controller PCB", id: "PCB kontroler", more: { en: "STM32F407", id: "STM32F407" } },
  { part: "Motor driver", en: "Motor driver", id: "Driver motor", more: { en: "BTS7960", id: "BTS7960" } },
  { part: "DC motor", en: "DC motor", id: "Motor DC", more: { en: "with encoder", id: "dengan encoder" } },
  { part: "12 V battery", en: "12 V battery", id: "Baterai 12 V", more: null },
];

/** The parts that get their name when a robot is open, by the model's own names. */
const PARTS: Record<string, [part: string, en: string, id: string][]> = {
  amr: [
    ["2D LiDAR", "2D LiDAR", "LiDAR 2D"],
    ["Kinect camera", "Kinect camera", "Kamera Kinect"],
    ["Controller PCB", "Controller PCB", "PCB kontroler"],
    ["Raspberry Pi 5", "Raspberry Pi 5", "Raspberry Pi 5"],
    ["12 V battery", "12 V battery", "Baterai 12 V"],
  ],
  "agv-line-follower": [
    ["Load cell", "Load cell", "Sensor beban"],
    ["LCD", "LCD", "LCD"],
    ["ESP32", "ESP32", "ESP32"],
    ["Line sensor", "Line sensor", "Sensor garis"],
  ],
  "rc-iot": [
    ["LCD", "LCD", "LCD"],
    ["ESP32", "ESP32", "ESP32"],
    ["Motor driver", "Motor driver", "Driver motor"],
    ["TT gear motor", "Gear motor", "Motor gearbox"],
  ],
};

export default function Home() {
  const { lang, t } = useLang();
  const { first } = useLead();
  const projects = projectsIn(lang);
  const slugs = projects.map((p) => p.slug);
  const api = useRef<Api | null>(null);
  const [at, setAt] = useState(-1);
  const [ready, setReady] = useState(false);
  // One project always has the light. "Open" is the second layer: the robot apart, the screen up close.
  const { open, picked, pick, show, close, area, entry } = useChoice(slugs);
  const [lit, setLit] = useState(picked ?? slugs[0]);
  const [all, setAll] = useState(false);
  const chosen = open ?? lit;
  const n = slugs.indexOf(chosen);
  const p = projects[n];
  const web = p.category === "Web";
  const down = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (ready && api.current) api.current.onStop = setAt;
  }, [ready]);
  useEffect(() => {
    if (open) setLit(open);
  }, [open]);
  useEffect(() => void api.current?.choose(chosen, !!open), [chosen, open, ready]);
  useEffect(() => {
    if (!open) return;
    const read = () => {
      const r = area.current!.getBoundingClientRect();
      if (r.bottom < innerHeight * 1.2 || r.top > innerHeight * 0.4) close(true);
    };
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [open, close, area]);

  const choose = (slug: string) => {
    setAll(false);
    if (open) show(slug);
    else setLit(slug);
    pick(slug);
  };
  const step = (by: number) => choose(slugs[(n + by + slugs.length) % slugs.length]);
  const air = (e: { target: EventTarget }) => !(e.target as Element).closest("a, button, .words, .names");
  const lean = (e: PointerEvent) => e.pointerType === "mouse" && api.current?.lean(!open && air(e) ? api.current.pick(e) : null);
  const letGo = (e: PointerEvent) => {
    const from = down.current;
    down.current = null;
    if (!from) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) return step(dx < 0 ? 1 : -1);
    if (Math.hypot(dx, dy) > 8 || !air(e)) return;
    const hit = api.current?.pick(e);
    if (hit && hit !== chosen) choose(hit);
    else if (hit && !open) show(hit);
  };
  const turn = (
    <>
      <button type="button" onClick={() => step(-1)}>
        {t("Previous", "Sebelumnya")}
      </button>
      <button type="button" className="count" aria-expanded={all} onClick={() => setAll(!all)}>
        {t(`${n + 1} of ${slugs.length}`, `${n + 1} dari ${slugs.length}`)}
      </button>
      <button type="button" onClick={() => step(1)}>
        {t("Next", "Berikutnya")}
      </button>
    </>
  );
  return (
    <Shell id="n05">
      <div className="ride">
        <div className="grounds" aria-hidden="true">
          <div>
            <div className="room" />
            <div className="night" />
          </div>
        </div>
        <Stage<Api> className="stage" scene={() => import("./scene")} apiRef={api} onReady={() => setReady(true)}>
          <div className="pool" aria-hidden="true" />
          <div className="lens" aria-hidden="true" />
        </Stage>
        <section className="first">
          <picture className="still">
            <source media="(max-width: 899px)" srcSet={stillPhone} />
            <img src={still} alt="" loading="lazy" />
          </picture>
          <h1>
            Raenaldi <br />
            Ardiansyah <br />
            Sidik
          </h1>
          <div className="say">
            {ready && (
              <ul className="stops">
                {STOPS.map((s, i) => (
                  <li key={s.part} data-on={at === i || undefined}>
                    <button
                      type="button"
                      aria-label={t(`Show ${s.en}`, `Sorot ${s.id}`)}
                      onFocus={() => api.current?.visit(i)}
                      onBlur={() => api.current?.visit(-1)}
                      onClick={() => api.current?.visit(i)}
                    >
                      {t(s.en, s.id)}
                      {s.more && <span>{t(s.more.en, s.more.id)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p>{first}</p>
            <div className="act">
              <a href="#work">{t("See the work", "Lihat karya")}</a>
              <CvDialog>
                <button type="button">{t("Download CV", "Unduh CV")}</button>
              </CvDialog>
            </div>
          </div>
        </section>
        <section
          id="work"
          ref={area}
          aria-labelledby="n05-work"
          data-inside={open ? (web ? "web" : "robot") : undefined}
          onKeyDown={(e) => {
            const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!by) return;
            e.preventDefault();
            step(by);
          }}
          onPointerMove={lean}
          onPointerLeave={() => api.current?.lean(null)}
          onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={letGo}
          onPointerCancel={() => (down.current = null)}
        >
          <div className="pane">
            <div className="names" data-all={all || undefined}>
              <h2 id="n05-work">{t("Work", "Karya")}</h2>
              <ul>
                {projects.map((x) => (
                  <li key={x.slug}>
                    <Link
                      {...entry(x.slug)}
                      aria-current={x.slug === chosen || undefined}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
                        e.preventDefault();
                        choose(x.slug);
                      }}
                    >
                      {x.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <img className="still pic" src={p.image!.src} alt={p.image!.alt} loading="lazy" />
            {Object.entries(PARTS).map(([slug, list]) =>
              list.map(([part, en, id]) => (
                <span key={slug + part} className="pin" data-robot={slug} data-pin={part} aria-hidden="true">
                  {t(en, id)}
                </span>
              )),
            )}
            <article className="words" key={p.slug} data-hide={all || undefined}>
              {open && (
                <button type="button" className="back" onClick={() => close()}>
                  <span aria-hidden="true">←</span> {t("Back", "Kembali")}
                </button>
              )}
              <h3 tabIndex={-1} data-heading="" aria-live="polite">
                {p.title}
              </h3>
              <p className="meta">
                <Meta p={p} />
              </p>
              <p className="sum">{p.summary}</p>
              {open && web && <p className="cap">{p.image!.caption}</p>}
              <p className="go">
                <Link href={`/work/${p.slug}`} className="btn">
                  {t("Open project", "Buka proyek")}
                </Link>
                {open ? (
                  <Site p={p} />
                ) : (
                  <button type="button" className="look" onClick={() => show(p.slug)}>
                    {web ? t("See it up close", "Lihat dari dekat") : t("Look inside", "Lihat isinya")}
                  </button>
                )}
              </p>
            </article>
            <div className="bar">{turn}</div>
          </div>
        </section>
      </div>
      <Rest
        moments={{
          skills: (
            <Moment className="again" scene={() => import("./part")} still={stillEnd}>
              <div className="lens" />
            </Moment>
          ),
        }}
      />
    </Shell>
  );
}
