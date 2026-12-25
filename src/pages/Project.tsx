import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { useParams } from "wouter";
import type { Project as Item } from "../data/projects";
import { CATEGORY, projectsIn, STATUS } from "../data/projects.id";
import { useLang } from "../lib/lang";
import { ExternalLink } from "../components/site-layout";
import { Shell } from "../components/home-lab/shell-a/shell";
import { RobotPanel } from "../components/robot-panel";
import { VersionModel } from "../components/project-versions";
import P02 from "../components/project-lab/p02";
import NotFound from "./not-found";
import "./project.css";

export default function Project({ story: Below = P02, to = (slug) => `/work/${slug}` }: { story?: ComponentType<StoryProps>; to?: StoryProps["to"] }) {
  const { slug = "" } = useParams<{ slug: string }>();
  const { lang, t } = useLang();
  const projects = projectsIn(lang);
  const index = projects.findIndex((x) => x.slug === slug);
  const p = projects[index];
  // The version picked in either row of version tabs; the 3D at the top and the details below follow it.
  const [version, setVersion] = useState("");

  // The header is dark for as long as the dark first screen is under it.
  const top = useRef<HTMLElement>(null);
  const [night, setNight] = useState(true);
  useEffect(() => {
    if (!top.current) return;
    const watch = new IntersectionObserver(([e]) => setNight(e.isIntersecting), { rootMargin: "-56px 0px 0px 0px" });
    watch.observe(top.current);
    return () => watch.disconnect();
  }, [!p]); // eslint-disable-line react-hooks/exhaustive-deps

  // Each project opens at its top, including when moving between projects with previous/next.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [slug]);
  useLayoutEffect(() => {
    if (p) document.title = `${p.title} — Raenaldi Ardiansyah`;
    return () => {
      document.title = "Raenaldi Ardiansyah — Web, Robots & Electronics";
    };
  }, [p]);

  if (!p) return <NotFound />;
  const previous = projects[index - 1];
  const next = projects[index + 1];

  return (
    <Shell id="project" back={t("All work", "Semua karya")} night={night}>
      <article>
        {/* The first screen goes on where the highlight on the home page stopped: the same dark, the same places. */}
        <header className="top" ref={top}>
          <div className="words">
            <p className="meta">
              {t(p.category, CATEGORY[p.category])} <span className="dot">·</span> {t(p.status, STATUS[p.status])}
            </p>
            <h1>{p.title}</h1>
            <p className="sum">{p.summary}</p>
            {p.links.length > 0 && (
              <ul className="links">
                {p.links.map((l) => (
                  <li key={l.href}>
                    <ExternalLink href={l.href}>{l.label}</ExternalLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="stage">
            {p.model && <RobotPanel model={p.model} dark />}
            {p.versions && <VersionModel versions={p.versions} active={version} onSelect={setVersion} />}
            {/* A robot with a Navigation view drives its map there, so the map is not shown twice.
                With versions, the image sits in its version's tab beside the schematic. */}
            {p.image && !p.model && !p.versions && <Picture key={p.slug} image={p.image} />}
          </div>
        </header>

        <Below p={p} version={version} onVersion={setVersion} previous={previous} next={next} to={to} />
      </article>
    </Shell>
  );
}

/** What a write-up is given. `to` is the address of another project. */
export type StoryProps = {
  p: Item;
  version: string;
  onVersion: (id: string) => void;
  previous?: Item;
  next?: Item;
  to: (slug: string) => string;
};

/** The screenshot keeps its place, with a light passing over it, until it is there. */
function Picture({ image }: { image: NonNullable<Item["image"]> }) {
  const [here, setHere] = useState(false);
  const { src, alt, width, height, caption } = image;
  return (
    <figure className="picture" style={{ "--shape": width / height } as CSSProperties}>
      <div className={here ? undefined : "wait"}>
        <img src={src} alt={alt} width={width} height={height} onLoad={() => setHere(true)} onError={() => setHere(true)} />
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
