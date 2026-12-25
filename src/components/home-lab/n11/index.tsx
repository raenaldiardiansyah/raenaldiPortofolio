// Home page option 11, Kombinasi: the first screen of 02, the choosing of 03 and the highlight of 05 on one floor. The
// robot drives off his name into the warehouse; a click turns the lights down and the lamp on over one project.
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type PointerEvent } from "react";
import { Link } from "wouter";
import { NAME } from "../../../data/profile";
import { projectsIn, STATUS } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import H07 from "../../below-lab/h07";
import { Stage } from "../kit";
import { Site, useChoice } from "../shell-a/choice";
import { Moment } from "../shell-a/moment";
import { Shell } from "../shell-a/shell";
import { eye, lay, layoutFor } from "./floor";
import type { Api } from "./scene";
import robot from "./robot.webp";
import still from "./still.webp";
import stillEnd from "./still-end.webp";
import stillHouse from "./still-house.webp";
import stillHousePhone from "./still-house-phone.webp";
import stillPhone from "./still-phone.webp";
import "./style.css";
import "./light.css";
import "./rest.css";
import "./widths.css";

/** Eight narrow columns: the longest name is cut to what everybody calls it. */
const SHORT: Record<string, string> = { "kai-rams": "KAI RAMS" };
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

/** `below`: another design for everything under the warehouse. The robot, its path and the closing scene stay. */
export default function Home({ below: Below = H07 }: { below?: ComponentType }) {
  const { lang, t } = useLang();
  const projects = projectsIn(lang);
  const slugs = projects.map((p) => p.slug);
  const api = useRef<Api | null>(null);
  const [ready, setReady] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const { open, show, close, step, area, onKeyDown, entry } = useChoice(slugs);
  const n = open ? slugs.indexOf(open) : 0;
  const p = open ? projects[n] : null;
  const web = p?.category === "Web";
  const section = useRef<HTMLElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  /** Where the warehouse stands on the page, and the last place it fills the window. */
  const reach = () => {
    const r = mark.current!.getBoundingClientRect();
    return { top: r.top + scrollY, last: r.bottom + scrollY - innerHeight };
  };
  /** The project that was open when the page came back: its words are there at once. */
  const back = useRef(open);
  useEffect(() => {
    if (open !== back.current) back.current = null;
  }, [open]);
  const down = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (ready && api.current) api.current.onStop = setAt;
  }, [ready]);
  useEffect(() => void api.current?.choose(open), [open, ready]);
  useEffect(() => void api.current?.point(over), [over]);
  useEffect(() => setAll(false), [open]);
  useEffect(() => {
    if (!open) return;
    setOver(null);
    const { top, last } = reach();
    // The dark needs the whole window. Its own jump there is over before anybody can have scrolled.
    if (scrollY < top - 1 || scrollY > last + 1) window.scrollTo({ top: Math.min(Math.max(scrollY, top), last), behavior: "instant" });
    const from = scrollY;
    const read = () => Math.abs(scrollY - from) > innerHeight * 0.15 && close(true);
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [!open]); // eslint-disable-line react-hooks/exhaustive-deps

  // The letters lie on the floor before the 3D is there; from then on the scene keeps them under its own camera.
  useLayoutEffect(() => {
    const el = section.current!;
    const lines = Array.from(el.querySelectorAll<HTMLElement>("h1 span"));
    const place = () => {
      if (el.querySelector('[data-stage="ready"]')) return;
      const l = layoutFor(el.clientWidth, el.clientHeight);
      lay(lines, lines.map((s) => s.offsetWidth), l, eye(l, el.clientWidth, el.clientHeight));
    };
    place();
    document.fonts.ready.then(place);
    const watch = new ResizeObserver(place);
    watch.observe(el);
    lines.forEach((s) => watch.observe(s));
    return () => watch.disconnect();
  }, []);

  const air = (e: { target: EventTarget }) => !(e.target as Element).closest("a, button, .names, .words");
  const letGo = (e: PointerEvent) => {
    const from = down.current;
    down.current = null;
    if (!from || !air(e)) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (open && e.pointerType !== "mouse" && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) return step(dx < 0 ? 1 : -1);
    const hit = !open && Math.hypot(dx, dy) <= 8 && api.current?.pick(e);
    if (hit) show(hit);
  };
  return (
    <Shell id="n11">
      <div className="ride" data-open={open ? "" : undefined}>
        <section className="first" ref={section}>
          <div className="night" aria-hidden="true" />
          <h1>
            {NAME.split(" ").map((w) => (
              <span key={w}>{w} </span>
            ))}
          </h1>
          <picture className="still">
            <source media="(max-width: 1099px)" srcSet={stillPhone} />
            <img src={still} alt="" loading="lazy" />
          </picture>
          <Stage<Api> className="stage" scene={() => import("./scene")} apiRef={api} onReady={() => setReady(true)}>
            <div className="frame" data-frame="" />
            <div className="lens" aria-hidden="true" />
            {Object.entries(PARTS).map(([slug, list]) =>
              list.map(([part, en, id]) => (
                <span key={slug + part} className="pin" data-robot={slug} data-pin={part} aria-hidden="true">
                  {t(en, id)}
                </span>
              )),
            )}
          </Stage>
        </section>
        <div id="work" className="mark" ref={mark} />
        <section
          className="choose"
          ref={area}
          aria-labelledby="n11-work"
          data-over={over ? "" : undefined}
          onKeyDown={(e) => {
            onKeyDown(e);
            const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            const links = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(".names a"));
            const i = links.indexOf(e.target as HTMLElement);
            if (!open && by && i >= 0) links[(i + by + links.length) % links.length].focus();
          }}
          onFocus={() => {
            const { top } = reach();
            if (scrollY < top - 1) window.scrollTo({ top, behavior: "instant" });
          }}
          onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={letGo}
          onPointerCancel={() => (down.current = null)}
          onPointerMove={(e) => e.pointerType === "mouse" && air(e) && setOver(api.current?.pick(e) ?? null)}
          onPointerLeave={() => setOver(null)}
        >
          <div className="pane" data-inside={p ? (web ? "web" : "robot") : undefined}>
            <h2 id="n11-work">{t("Work", "Karya")}</h2>
            <small>{t("Simulation", "Simulasi")}</small>
            <picture className="still house">
              <source media="(max-width: 599px)" srcSet={stillHousePhone} />
              <img src={stillHouse} alt="" loading="lazy" />
            </picture>
            <ul className="names" data-all={all || undefined}>
              {projects.map((x) => (
                <li key={x.slug} data-on={(open ? open === x.slug : at === x.slug) || undefined}>
                  <Link
                    {...entry(x.slug)}
                    onPointerEnter={(e) => e.pointerType === "mouse" && setOver(x.slug)}
                    onPointerLeave={() => setOver(null)}
                    onFocus={(e) => e.relatedTarget && setOver(x.slug)} // not when a closed project gives it back: the AMR drives on
                    onBlur={() => setOver(null)}
                  >
                    {SHORT[x.slug] ?? x.title}
                  </Link>
                </li>
              ))}
            </ul>
            {p && (
              <>
                <img className="still pic" src={p.image!.src} alt={p.image!.alt} />
                <article className="words" key={p.slug} data-back={back.current === p.slug || undefined} data-hide={all || undefined}>
                  <button type="button" className="back" onClick={() => close()}>
                    <span aria-hidden="true">←</span> {t("Back to the warehouse", "Kembali ke gudang")}
                  </button>
                  <h3 tabIndex={-1} data-heading="" aria-live="polite">
                    {p.title}
                  </h3>
                  <p className="meta">
                    {t(p.status, STATUS[p.status])} <span className="dot">·</span> {p.timeline}
                  </p>
                  <p className="sum">{p.summary}</p>
                  <p className="cap">{p.image!.caption}</p>
                  <p className="go">
                    <Link href={`/work/${p.slug}`} className="btn">
                      {t("Open project", "Buka proyek")}
                    </Link>
                    <Site p={p} />
                  </p>
                </article>
                <div className="bar">
                  <button type="button" onClick={() => step(-1)}>
                    {t("Previous", "Sebelumnya")}
                  </button>
                  <button type="button" className="count" aria-expanded={all} onClick={() => setAll(!all)}>
                    {t(`${n + 1} of ${slugs.length}`, `${n + 1} dari ${slugs.length}`)}
                  </button>
                  <button type="button" onClick={() => step(1)}>
                    {t("Next", "Berikutnya")}
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
      <div className="down">
        {/* The robot on its way down the page: it stays at one height of the window, beside whatever is being read. */}
        <div className="rail" aria-hidden="true">
          <div className="trail">
            <i />
          </div>
          <div className="rider">
            <img src={robot} alt="" />
          </div>
        </div>
        <Below />
        <div className="ending">
          <Moment early={ready} className="home" scene={() => import("./home")} still={stillEnd} />
        </div>
      </div>
    </Shell>
  );
}
