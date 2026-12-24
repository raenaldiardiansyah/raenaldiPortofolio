// Home page option 3, Gudang: a small white warehouse holds his eight projects and the AMR works in it.
import { useEffect, useRef, useState, type PointerEvent } from "react";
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

/** Eight narrow columns: the longest name is cut to what everybody calls it. */
const SHORT: Record<string, string> = { "kai-rams": "KAI RAMS" };

export default function Home() {
  const { lang, t } = useLang();
  const { first } = useLead();
  const projects = projectsIn(lang);
  const api = useRef<Api | null>(null);
  const [ready, setReady] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const { open, show, close, step, area, onKeyDown, entry } = useChoice(projects.map((p) => p.slug));
  const p = projects.find((x) => x.slug === open);
  const down = useRef<{ x: number; y: number } | null>(null);
  const [over, setOver] = useState<string | null>(null);

  useEffect(() => {
    if (ready && api.current) api.current.onStop = setAt;
  }, [ready]);
  useEffect(() => void api.current?.choose(open), [open, ready]);
  useEffect(() => void api.current?.point(over), [over]);
  useEffect(() => {
    if (!open) return;
    // On a phone the words take the list's place under the scene: start at the top of it.
    if (innerWidth < 900 && area.current!.getBoundingClientRect().top < -40) area.current!.scrollIntoView({ block: "start" });
    const read = () => area.current!.getBoundingClientRect().bottom < innerHeight * 0.3 && close(true);
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [open, close, area]);

  const air = (e: { target: EventTarget }) => !(e.target as Element).closest("a, button, .panel, .strip, .say");
  const letGo = (e: PointerEvent) => {
    const from = down.current;
    down.current = null;
    if (!from || !air(e)) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (open && e.pointerType !== "mouse" && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) return step(dx < 0 ? 1 : -1);
    const hit = Math.hypot(dx, dy) <= 8 && api.current?.pick(e);
    if (hit) show(hit);
  };
  const web = p?.category === "Web";
  return (
    <Shell id="n03">
      <section
        id="work"
        className="first"
        ref={area}
        aria-labelledby="n03-work"
        data-open={open ? "" : undefined}
        data-over={over ? "" : undefined}
        onKeyDown={(e) => {
          onKeyDown(e);
          const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          const links = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(".strip a"));
          const i = links.indexOf(e.target as HTMLElement);
          if (!open && by && i >= 0) links[(i + by + links.length) % links.length].focus();
        }}
        onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY })}
        onPointerUp={letGo}
        onPointerCancel={() => (down.current = null)}
        onPointerMove={(e) => e.pointerType === "mouse" && air(e) && setOver(api.current?.pick(e) ?? null)}
        onPointerLeave={() => setOver(null)}
      >
        <Stage<Api> className="stage" scene={() => import("./scene")} apiRef={api} onReady={() => setReady(true)} />
        <h1>{NAME}</h1>
        <div className="say" inert={!!open}>
          <p>{first}</p>
          <CvDialog>
            <button type="button">{t("Download CV", "Unduh CV")}</button>
          </CvDialog>
          <small>{t("Simulation", "Simulasi")}</small>
        </div>
        <div className="frame" data-frame="">
          <picture className="still">
            <source media="(max-width: 899px)" srcSet={stillPhone} />
            <img src={still} alt="" loading="lazy" />
          </picture>
        </div>
        <h2 id="n03-work" className="sr-only">
          {t("Work", "Karya")}
        </h2>
        <ul className="strip" onPointerEnter={() => api.current?.hold(true)} onPointerLeave={() => api.current?.hold(false)}>
          {projects.map((x) => (
            <li key={x.slug} data-on={(open ? open === x.slug : at === x.slug) || undefined}>
              <Link
                {...entry(x.slug)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setOver(x.slug)}
                onPointerLeave={() => setOver(null)}
                onFocus={() => setOver(x.slug)}
                onBlur={() => setOver(null)}
              >
                {SHORT[x.slug] ?? x.title}
              </Link>
            </li>
          ))}
        </ul>
        {p && (
          <article className="panel">
            <button type="button" className="back" onClick={() => close()}>
              <span aria-hidden="true">←</span> {t("Back to the warehouse", "Kembali ke gudang")}
            </button>
            <div className="text" key={p.slug}>
              <h3 tabIndex={-1} data-heading="" aria-live="polite">
                {p.title}
              </h3>
              <p className="meta">
                <Meta p={p} />
              </p>
              <p className="sum">{p.summary}</p>
              <figure data-web={web || undefined}>
                <img src={p.image!.src} alt={p.image!.alt} />
                <figcaption>{p.image!.caption}</figcaption>
              </figure>
              <p className="role">{p.role}</p>
              <p className="meta">{p.stack.join(", ")}</p>
              <p className="go">
                <Link href={`/work/${p.slug}`} className="btn">
                  {t("Open project", "Buka proyek")}
                </Link>
                <Site p={p} />
              </p>
            </div>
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
      </section>
      <Rest moments={{ skills: <Moment className="lane" scene={() => import("./lane")} still={stillEnd} /> }} />
    </Shell>
  );
}
