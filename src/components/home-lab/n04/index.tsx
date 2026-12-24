// Home page option 4, Pindai: the page is empty until the LiDAR turns and draws the corridor he mapped, then the robot.
// Below it the list of projects is the scanner: a name throws its beam, and points build what it names.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import { NAME } from "../../../data/profile";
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

/** The parts that get their name when a robot is open, by the model's own names. */
const PARTS: Record<string, [part: string, en: string, id: string][]> = {
  amr: [
    ["2D LiDAR", "2D LiDAR", "LiDAR 2D"],
    ["Kinect camera", "Kinect camera", "Kamera Kinect"],
    ["Controller PCB", "Controller PCB", "PCB kontroler"],
    ["Raspberry Pi 5", "Raspberry Pi 5", "Raspberry Pi 5"],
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
  ],
};

export default function Home() {
  const { lang, t } = useLang();
  const { first } = useLead();
  const projects = projectsIn(lang);
  const slugs = projects.map((p) => p.slug);
  const api = useRef<Api | null>(null);
  const [ready, setReady] = useState(false);
  // The pinned project, and the one the pointer rests on; "open" is the second layer, up close.
  const { open, picked, pick, show, close, area, entry } = useChoice(slugs);
  const [pinned, setPinned] = useState(picked ?? slugs[0]);
  const [over, setOver] = useState<string | null>(null);
  const chosen = open ?? over ?? pinned;
  const n = slugs.indexOf(chosen);
  const p = projects[n];
  const web = p.category === "Web";
  const wait = useRef(0);

  useEffect(() => void api.current?.choose(chosen, web, !!open), [chosen, web, open, ready]);
  useEffect(() => {
    if (open) setPinned(open);
  }, [open]);
  useEffect(() => pick(pinned), [pinned, pick]);
  useEffect(() => {
    if (!open) return;
    const read = () => {
      const r = area.current!.getBoundingClientRect();
      if (r.bottom < innerHeight * 0.6 || r.top > innerHeight * 0.4) close(true);
    };
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [open, close, area]);

  const rest = (slug: string | null) => {
    clearTimeout(wait.current);
    wait.current = window.setTimeout(() => setOver(slug), 180);
  };
  /** On a phone the words open under the name: brings them into the window whole. */
  const bring = () => {
    if (innerWidth >= 900) return;
    setTimeout(() => {
      const low = (area.current?.querySelector(".under")?.getBoundingClientRect().bottom ?? 0) - innerHeight;
      if (low > 0) scrollBy({ top: low });
    }, 60);
  };
  const choose = (slug: string) => {
    clearTimeout(wait.current);
    setOver(null);
    if (open) show(slug);
    else setPinned(slug);
    bring();
  };
  const step = (by: number, focus = false) => {
    const next = slugs[(n + by + slugs.length) % slugs.length];
    choose(next);
    if (focus && !open) area.current?.querySelector<HTMLElement>(`[data-entry="${next}"]`)?.focus({ preventScroll: true });
  };
  const words = (
    <article className="words" key={p.slug}>
      <p className="sum">{open && web ? p.image!.caption : p.summary}</p>
      <p className="meta">
        <Meta p={p} />
      </p>
      <p className="go">
        <Link href={`/work/${p.slug}`} className="btn">
          {t("Open project", "Buka proyek")}
        </Link>
        {open ? (
          <Site p={p} />
        ) : (
          <button type="button" className="look" onClick={() => (show(p.slug), bring())}>
            {web ? t("See it up close", "Lihat dari dekat") : t("Look inside", "Lihat isinya")}
          </button>
        )}
      </p>
    </article>
  );
  return (
    <Shell id="n04">
      <div className="ride">
        <div className="hold">
          <Stage<Api> className="stage" scene={() => import("./scene")} apiRef={api} onReady={() => setReady(true)} />
        </div>
        <section className="first">
          <picture className="still">
            <source media="(max-width: 899px)" srcSet={stillPhone} />
            <img src={still} alt="" loading="lazy" />
          </picture>
          <h1>{NAME}</h1>
          <div className="say">
            <p>{first}</p>
            <div className="act">
              <a href="#work">{t("See the work", "Lihat karya")}</a>
              <CvDialog>
                <button type="button">{t("Download CV", "Unduh CV")}</button>
              </CvDialog>
            </div>
            <small>{t("Corridor: a visualisation of my SLAM map", "Koridor: visualisasi peta SLAM saya")}</small>
          </div>
        </section>
        <section
          id="work"
          ref={area}
          aria-labelledby="n04-work"
          data-inside={open ? (web ? "web" : "robot") : undefined}
          onKeyDown={(e) => {
            const by = /^Arrow(Down|Right)$/.test(e.key) ? 1 : /^Arrow(Up|Left)$/.test(e.key) ? -1 : 0;
            // Up and down belong to the list; elsewhere they scroll the page.
            if (!by || (/Up|Down/.test(e.key) && !(e.target as Element).closest(".names"))) return;
            e.preventDefault();
            step(by, true);
          }}
        >
          <div className="board">
            <svg className="fan" data-fan="" aria-hidden="true">
              <polygon />
            </svg>
            <div className="field">
              <div className="frame" data-frame="">
                {p.image && (
                  <div className="shot" data-shot={web ? p.slug : undefined} data-robot={web ? undefined : ""} style={{ "--ratio": p.image.width / p.image.height } as CSSProperties}>
                    <img key={p.slug} src={p.image.src} alt={p.image.alt} />
                    <i className="line" />
                  </div>
                )}
              </div>
            </div>
            {Object.entries(PARTS).map(([slug, list]) =>
              list.map(([part, en, id]) => (
                <span key={slug + part} className="pin" data-robot={slug} data-pin={part} aria-hidden="true">
                  {t(en, id)}
                </span>
              )),
            )}
            <div className="names" inert={!!open && web}>
              <h2 id="n04-work">{t("Work", "Karya")}</h2>
              <ul onPointerLeave={(e) => e.pointerType === "mouse" && rest(null)}>
                {projects.map((x) => (
                  <li key={x.slug} data-on={x.slug === chosen || undefined}>
                    <Link
                      {...entry(x.slug)}
                      aria-current={x.slug === chosen || undefined}
                      onPointerEnter={(e) => e.pointerType === "mouse" && !open && rest(x.slug)}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
                        e.preventDefault();
                        choose(x.slug);
                      }}
                    >
                      {x.title}
                    </Link>
                    {x.slug === chosen && <div className="under">{words}</div>}
                  </li>
                ))}
              </ul>
            </div>
            {open && (
              <div className="top">
                <button type="button" className="back" onClick={() => close()}>
                  <span aria-hidden="true">←</span> {t("Back", "Kembali")}
                </button>
                <h3 tabIndex={-1} data-heading="">
                  {p.title}
                </h3>
                <p className="turn">
                  <button type="button" onClick={() => step(-1)}>
                    {t("Previous", "Sebelumnya")}
                  </button>
                  <button type="button" onClick={() => step(1)}>
                    {t("Next", "Berikutnya")}
                  </button>
                </p>
              </div>
            )}
            <p className="sr-only" aria-live="polite">
              {p.title}
            </p>
            <div className="beside">{words}</div>
          </div>
        </section>
      </div>
      <Rest moments={{ contact: <Moment className="again" scene={() => import("./again")} still={stillEnd} /> }} />
    </Shell>
  );
}
