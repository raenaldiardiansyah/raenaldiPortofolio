// Home page option 2, Rute: his name is painted on the floor and the robot drives its pure pursuit path between the lines.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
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
import { eye, lay, layoutFor, STOP_AT } from "./floor";
import type { Api } from "./scene";
import still from "./still.webp";
import stillEnd from "./still-end.webp";
import stillPhone from "./still-phone.webp";
import "./style.css";

/** How many words of the longer names go on the first painted line. */
const BREAK: Record<string, number> = { amr: 1, "kai-rams": 2 };
/** Without WebGL, or with reduced motion, the ride is a plain list of the same eight projects. */
const canRide = () => !matchMedia("(prefers-reduced-motion: reduce)").matches && !!document.createElement("canvas").getContext("webgl2");

export default function Home() {
  const { lang, t } = useLang();
  const { first } = useLead();
  const projects = projectsIn(lang);
  const slugs = projects.map((p) => p.slug);
  const api = useRef<Api | null>(null);
  const ride = useRef<HTMLDivElement>(null);
  const [plain] = useState(() => !canRide());
  const [at, setAt] = useState(-1);
  const [all, setAll] = useState(false);
  const { open, show, close, area, entry } = useChoice(slugs);
  const here = Math.min(7, Math.max(0, at));

  useEffect(() => void api.current?.open(open), [open]);
  // It closes by itself once the visitor has scrolled on.
  useEffect(() => {
    if (!open) return;
    const from = scrollY;
    const read = () => Math.abs(scrollY - from) > innerHeight * 0.15 && close(true);
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [open, close]);

  /** Scrolls to a stop. From far away it jumps to one stop before, so the robot always arrives by driving. */
  const go = (i: number) => {
    setAll(false);
    const top = (n: number) => ride.current!.getBoundingClientRect().top + scrollY + STOP_AT(n) * innerHeight;
    if (Math.abs(i - at) > 2) window.scrollTo({ top: top(i > at ? i - 1 : i + 1), behavior: "instant" });
    window.scrollTo({ top: top(i), behavior: "smooth" });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const by = ["ArrowDown", "ArrowRight"].includes(e.key) ? 1 : ["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 0;
    if (!by || plain || at + by < 0 || at + by > 7) return;
    e.preventDefault();
    go(at + by);
    if ((e.target as Element).closest(".names")) area.current?.querySelector<HTMLElement>(`[data-entry="${slugs[at + by]}"]`)?.focus({ preventScroll: true });
  };
  const section = useRef<HTMLElement>(null);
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
  return (
    <Shell id="n02">
      <div className="ride" ref={ride} data-plain={plain || undefined} data-open={open ? "" : undefined}>
        <section
          className="first"
          ref={section}
          onClick={(e) => {
            const hit = !open && api.current?.pick(e);
            if (hit) show(hit);
          }}
        >
          <h1>
            {NAME.split(" ").map((w) => (
              <span key={w}>{w} </span>
            ))}
          </h1>
          {!plain &&
            projects.map((p) => {
              const words = p.title.split(" "), n = BREAK[p.slug] ?? words.length;
              return (
                <p key={p.slug} className="paint" aria-hidden="true">
                  {[words.slice(0, n), words.slice(n)].filter((l) => l.length).map((l) => (
                    <span key={l.join()}>{l.join(" ")}</span>
                  ))}
                </p>
              );
            })}
          <picture className="still">
            <source media="(max-width: 1099px)" srcSet={stillPhone} />
            <img src={still} alt="" loading="lazy" />
          </picture>
          <Stage<Api>
            className="stage"
            scene={() => import("./scene")}
            apiRef={api}
            onReady={() => {
              if (!api.current) return;
              api.current.onStop = setAt;
              api.current.open(open);
            }}
          />
          <div className="say" inert={at >= 0}>
            <p>{first}</p>
            <div className="act">
              <a href="#work">{t("See the work", "Lihat karya")}</a>
              <CvDialog>
                <button type="button">{t("Download CV", "Unduh CV")}</button>
              </CvDialog>
            </div>
          </div>
        </section>
        <div id="work" className="mark" />
        <section className="work" ref={area} aria-labelledby="n02-work" onKeyDown={onKeyDown}>
          <div className="pane" data-on={plain || (at >= 0 && at < 8) || undefined}>
            <div className="names" data-all={all || undefined}>
              <h2 id="n02-work">{t("Work", "Karya")}</h2>
              {!plain && (
                <ul>
                  {projects.map((p, i) => (
                    <li key={p.slug}>
                      <Link
                        {...entry(p.slug)}
                        aria-current={at === i || undefined}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
                          e.preventDefault();
                          go(i);
                        }}
                      >
                        {p.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {projects.map((p, i) => {
              const web = p.category === "Web", on = open === p.slug;
              if (!plain && i !== here) return null;
              return (
                <article key={p.slug} className="stop" data-web={web || undefined} data-hide={all || undefined}>
                  {on && (
                    <button type="button" className="back" onClick={() => close()}>
                      <span aria-hidden="true">←</span> {t("Back", "Kembali")}
                    </button>
                  )}
                  <h3 tabIndex={-1} data-heading={i === here ? "" : undefined} aria-live="polite">
                    {p.title}
                  </h3>
                  {plain && <img src={p.image!.src} alt={p.image!.alt} loading="lazy" />}
                  {plain && <p className="cap">{p.image!.caption}</p>}
                  <p className="meta">
                    <Meta p={p} />
                  </p>
                  <p className="sum">{p.summary}</p>
                  {on && web && <p className="cap">{p.image!.caption}</p>}
                  <p className="go">
                    <Link href={`/work/${p.slug}`} className="btn">
                      {t("Open project", "Buka proyek")}
                    </Link>
                    {plain || on ? (
                      <Site p={p} />
                    ) : (
                      <button type="button" onClick={() => show(p.slug)}>
                        {web ? t("See it up close", "Lihat dari dekat") : t("Look inside", "Lihat isinya")}
                      </button>
                    )}
                  </p>
                </article>
              );
            })}
            {!plain && (
              <div className="bar">
                <button type="button" disabled={here === 0} onClick={() => go(here - 1)}>
                  {t("Previous", "Sebelumnya")}
                </button>
                <button type="button" className="count" aria-expanded={all} onClick={() => setAll(!all)}>
                  {t(`${here + 1} of 8`, `${here + 1} dari 8`)}
                </button>
                <button type="button" disabled={here === 7} onClick={() => go(here + 1)}>
                  {t("Next", "Berikutnya")}
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
      <Rest moments={{ contact: <Moment className="home" scene={() => import("./home")} still={stillEnd} /> }} />
    </Shell>
  );
}
