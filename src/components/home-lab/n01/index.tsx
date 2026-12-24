// Home page option 1, Perakitan: the robot's 26 parts hang round his name, then find their places.
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { projectsIn } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { CvDialog } from "../../cv-dialog";
import { Stage } from "../kit";
import { Meta, Site, useChoice } from "../shell-a/choice";
import { Moment } from "../shell-a/moment";
import { Rest } from "../shell-a/rest";
import { Shell, useLead } from "../shell-a/shell";
import type { Api, Shown } from "./scene";
import still from "./still.webp";
import stillEnd from "./still-end.webp";
import stillPhone from "./still-phone.webp";
import "./style.css";

const PART_ID: Record<string, string> = {
  Chassis: "Sasis", "Tow hitch": "Penarik", "Caster wheel": "Roda bebas", "Drive wheel": "Roda penggerak", Gearbox: "Gearbox",
  "DC motor": "Motor DC", "12 V battery": "Baterai 12 V", "Controller PCB": "PCB kontroler", "Motor driver": "Driver motor",
  "Battery bay lid": "Tutup baterai", Mast: "Tiang", "Kinect camera": "Kamera Kinect", "2D LiDAR": "LiDAR 2D",
};
const DETAIL_ID: Record<string, string> = {
  "motor-driven pin": "pin digerakkan motor", "with encoder": "dengan encoder", "in series, 24 V to the motors": "seri, 24 V ke motor",
  "controller supply": "catu daya kontroler", "runs ROS 2": "menjalankan ROS 2", "40 × 40 mm profile": "profil 40 × 40 mm",
};

export default function Home() {
  const { lang, t } = useLang();
  const { first } = useLead();
  const projects = projectsIn(lang);
  const api = useRef<Api | null>(null);
  const { open, close, step, show, area, onKeyDown, entry } = useChoice(projects.map((p) => p.slug));
  const [over, setOver] = useState<string | null>(null);
  const [part, setPart] = useState<Shown | null>(null);
  const [on, setOn] = useState(false);
  const say = (p: Shown | null) => {
    if (p) setPart(p); // the last text stays while it fades out
    setOn(!!p);
  };
  const [name, times] = (part?.label ?? "").split(" ×");
  const p = projects.find((x) => x.slug === open);
  const web = p?.category === "Web";

  useEffect(() => void api.current?.choose(open), [open]);
  useEffect(() => void api.current?.point(over), [over]);
  // It closes by itself once the visitor has scrolled on.
  useEffect(() => {
    if (!open) return;
    const read = () => {
      const r = area.current!.getBoundingClientRect();
      if (r.bottom < innerHeight * 0.45 || r.top > innerHeight * 0.5) close(true);
    };
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [open, close, area]);

  /** Only the empty air of the section: its buttons and links answer for themselves. */
  const air = (e: { target: EventTarget }) => !(e.target as Element).closest("a, button, .proj");
  return (
    <Shell id="n01">
      <div className="ride" data-open={open ? (web ? "web" : "robot") : undefined}>
        <Stage<Api>
          className="stage"
          scene={() => import("./scene")}
          apiRef={api}
          onReady={() => {
            if (!api.current) return;
            api.current.onPart = say;
            api.current.choose(open);
          }}
        >
          <svg className="wire" data-on={(over && !open) || undefined} aria-hidden="true">
            <polyline data-wire="" pathLength={1} />
          </svg>
        </Stage>
        <section className="first">
          <picture className="still">
            <source media="(max-width: 1023px)" srcSet={stillPhone} />
            <img src={still} alt="" loading="lazy" />
          </picture>
          <h1>
            <span className="a">
              Raenaldi
              <br aria-hidden="true" />
              &nbsp;
            </span>{" "}
            <span className="b">
              Ardiansyah
              <br /> Sidik
            </span>
          </h1>
          <p className="part" data-on={on || undefined} aria-hidden="true">
            <b>
              {t(name, PART_ID[name] ?? name)}
              {times && ` ×${times}`}
            </b>
            <span>{part?.detail && t(part.detail, DETAIL_ID[part.detail] ?? part.detail)}</span>
          </p>
          <p className="say">{first}</p>
          <div className="act">
            <a href="#work">{t("See the work", "Lihat karya")}</a>
            <CvDialog>
              <button type="button">{t("Download CV", "Unduh CV")}</button>
            </CvDialog>
          </div>
        </section>
        <section
          id="work"
          ref={area}
          aria-labelledby="n01-work"
          data-over={over ?? undefined}
          onKeyDown={onKeyDown}
          onPointerMove={(e) => e.pointerType === "mouse" && !open && air(e) && setOver(api.current?.pick(e) ?? null)}
          onPointerLeave={() => setOver(null)}
          onClick={(e) => {
            if (!air(e)) return;
            const hit = !open && api.current?.pick(e);
            if (hit) show(hit);
          }}
        >
          <div className="pane">
            <div className="list" inert={!!open} data-off={!!open || undefined}>
              <h2 id="n01-work">{t("Work", "Karya")}</h2>
              <ul>
                {projects.map((x) => (
                  <li key={x.slug}>
                    <Link
                      {...entry(x.slug)}
                      data-over={over === x.slug || undefined}
                      onPointerEnter={(e) => e.pointerType === "mouse" && setOver(x.slug)}
                      onFocus={() => setOver(x.slug)}
                      onBlur={() => setOver(null)}
                    >
                      {x.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <img className="still pic" src={(p ?? projects[1]).image!.src} alt={(p ?? projects[1]).image!.alt} loading="lazy" />
            {p && (
              <article className="proj" key={p.slug}>
                <button type="button" className="back" onClick={() => close()}>
                  <span aria-hidden="true">←</span> {t("Back", "Kembali")}
                </button>
                <h3 tabIndex={-1} data-heading="" aria-live="polite">
                  {p.title}
                </h3>
                <p className="meta">
                  <Meta p={p} />
                </p>
                <p className="sum">{p.summary}</p>
                <p className="more">{p.role}</p>
                <p className="more">{p.stack.join(", ")}</p>
                <p className="go">
                  <Link href={`/work/${p.slug}`} className="btn">
                    {t("Open project", "Buka proyek")}
                  </Link>
                  <Site p={p} />
                </p>
                <p className="turn">
                  <button type="button" onClick={() => step(-1)}>
                    {t("Previous", "Sebelumnya")}
                  </button>
                  <button type="button" onClick={() => step(1)}>
                    {t("Next", "Berikutnya")}
                  </button>
                </p>
              </article>
            )}
            {p && web && <p className="cap" data-tall={p.image!.height > p.image!.width || undefined}>{p.image!.caption}</p>}
          </div>
        </section>
      </div>
      <Rest moments={{ contact: <Moment className="whole" scene={() => import("./whole")} still={stillEnd} /> }} />
    </Shell>
  );
}
