import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { NAME, role } from "../../../data/profile";
import { projectsIn } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { Stage } from "../kit";
import { Hold, Page, short, what } from "../shared-b/chrome";
import { Moment } from "../shared-b/moment";
import { useOpen } from "../shared-b/open";
import { Panel } from "../shared-b/panel";
import { About, AllProjects, Contact, Experience, Now, Skills } from "../shared-b/rest";
import type { BoxApi } from "./scene";
import still from "./moment.webp";
import "./style.css";

const [first, ...others] = NAME.split(" ");

export default function OpenBox() {
  const { lang, t } = useLang();
  const projects = projectsIn(lang);
  const api = useRef<BoxApi | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState<"box" | number | null>(null);
  const [ready, setReady] = useState(false);
  const [layer, setLayer] = useState(0);
  const [list, setList] = useState(() => sessionStorage.getItem("n10-list") === "1");
  // Three levels: the shut box, all eight ("all"), one project (its slug).
  const { open, go, back } = useOpen();
  const chosen = projects.findIndex((p) => p.slug === open);
  const last = useRef(-1);

  useEffect(() => {
    if (ready) void api.current?.go(open === null ? null : chosen < 0 ? "all" : chosen, layer);
  }, [open, chosen, layer, ready]);
  useEffect(() => {
    if (open === "all") {
      const from = names.current?.querySelectorAll("button")[last.current];
      // The name can take the focus as soon as it is back on the page.
      if (from && !list) setTimeout(() => from.focus({ preventScroll: true }), 420);
      else title.current?.focus({ preventScroll: true });
    }
    last.current = chosen;
  }, [open, chosen, list]);
  // "Work" in the header means the eight, not the shut box.
  useEffect(() => {
    const work = (e: MouseEvent) => {
      if ((e.target as Element).closest?.('.n10 a[href="#work"]') && !history.state?.lab) {
        // Following the link itself would add a step to the history and shut the box again.
        e.preventDefault();
        document.getElementById("work")!.scrollIntoView();
        go("all", { from: button.current });
      }
    };
    document.addEventListener("click", work);
    return () => document.removeEventListener("click", work);
  }, [go]);

  const point = (on: "box" | number | null) => {
    if (on === near) return;
    setNear(on);
    api.current?.near(on);
  };
  const enter = (i: number, across = false) => {
    setLayer(0);
    point(null);
    go(projects[(i + projects.length) % projects.length].slug, { across });
  };
  const walk = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[e.key];
    const all = Array.from(names.current!.querySelectorAll("button"));
    const to = all[all.indexOf(e.target as HTMLButtonElement) + (by ?? 99)];
    if (!to) return;
    e.preventDefault();
    to.focus();
  };
  const choose = (on: boolean) => {
    setList(on);
    sessionStorage.setItem("n10-list", on ? "1" : "0");
  };

  return (
    <Page
      id="n10"
      first={
        <section id="work" className="first" data-open={open !== null || undefined} data-level={open === null ? 1 : chosen < 0 ? 2 : 3}>
          <Stage scene={() => import("./scene")} apiRef={api} onReady={() => setReady(true)} className="stage hb-open" fallback={<Hold className="hold" image={still} />}>
            <div className="frame" data-frame />
            <div className="shelf" data-shelf-frame />
            <div className="hb-openframe" data-open-frame />
            <div
              className="touch"
              style={{ cursor: near !== null ? "pointer" : undefined }}
              onPointerMove={(e) => e.pointerType === "mouse" && point(api.current?.at(e) ?? null)}
              onPointerLeave={() => point(null)}
              onClick={(e) => {
                const hit = api.current?.at(e) ?? null;
                if (hit === "box") button.current?.click();
                else if (hit !== null) enter(hit);
              }}
            />
            <div className="name">
              <h1>
                <span>{first}</span> <span>{others.join(" ")}</span>
              </h1>
              <p>{role[lang]}</p>
              <p className="what">{what(lang)}</p>
              <button ref={button} type="button" className="open" onClick={() => go("all", { from: button.current })} onPointerEnter={() => point("box")} onPointerLeave={() => point(null)} onFocus={() => point("box")} onBlur={() => point(null)}>
                {t("Open all eight projects", "Buka kedelapan proyek")}
              </button>
            </div>
            <div className="names" ref={names} onKeyDown={walk}>
              {projects.map((p, i) => (
                <button key={p.slug} type="button" data-name data-on={near === i || undefined} onClick={() => enter(i)} onPointerEnter={() => point(i)} onPointerLeave={() => point(null)} onFocus={() => point(i)} onBlur={() => point(null)}>
                  {short(p.title)}
                </button>
              ))}
            </div>
            {open === "all" && (
              <>
                {(list || !ready) && (
                  <div className="list">
                    <AllProjects />
                  </div>
                )}
                <div className="bar">
                  <button type="button" onClick={back} aria-label={t("Close the box", "Tutup kotaknya")}>
                    <ArrowLeft aria-hidden="true" />
                  </button>
                  <h2 ref={title} tabIndex={-1}>
                    {t("All projects", "Semua proyek")}
                  </h2>
                  <div role="group" aria-label={t("Show as", "Tampilkan sebagai")}>
                    <button type="button" aria-pressed={!list} onClick={() => choose(false)}>
                      {t("Boxes", "Kotak")}
                    </button>
                    <button type="button" aria-pressed={list} onClick={() => choose(true)}>
                      {t("List", "Daftar")}
                    </button>
                  </div>
                </div>
              </>
            )}
            {chosen >= 0 && <div className="hb-melt" />}
            {chosen >= 0 && <Panel project={projects[chosen]} layer={layer} onLayer={setLayer} onStep={(by) => enter(chosen + by, true)} onBack={back} back={t("All projects", "Semua proyek")} />}
          </Stage>
        </section>
      }
    >
      <AllProjects />
      <Now />
      <About />
      <Experience fold />
      <Skills fold />
      <Contact aside={<Moment className="last" scene={() => import("./moment")} still={still} />} />
    </Page>
  );
}
