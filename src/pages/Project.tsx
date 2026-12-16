import { useLayoutEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "wouter";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CATEGORY, projectsIn } from "../data/projects.id";
import { useLang } from "../lib/lang";
import { ExternalLink, SiteLayout, StatusTag } from "../components/site-layout";
import { RobotPanel } from "../components/robot-panel";
import { ProjectVersions, VersionModel } from "../components/project-versions";
import NotFound from "./not-found";

export default function Project() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { lang, t } = useLang();
  const projects = projectsIn(lang);
  const index = projects.findIndex((x) => x.slug === slug);
  const p = projects[index];
  // The version picked in either row of version tabs; the 3D at the top and the details below follow it.
  const [version, setVersion] = useState("");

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

  const facts = [
    { term: t("Role", "Peran"), detail: p.role },
    { term: t("Context", "Konteks"), detail: p.context },
    { term: t("Timeline", "Waktu"), detail: p.timeline },
    { term: t("Stack", "Teknologi"), detail: p.stack.join(", ") },
  ];

  return (
    <SiteLayout section="work">
      <article className="pt-8 md:pt-12">
        <a href="/#work" className="link inline-flex h-11 items-center gap-2 text-sm text-muted-foreground">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("All work", "Semua karya")}
        </a>

        <header className="mt-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="label">{t(p.category, CATEGORY[p.category])}</span>
            <StatusTag status={p.status} />
          </div>
          <h1 className="mt-4 max-w-3xl text-4xl font-medium leading-[1.08] tracking-[-0.025em] md:text-5xl">{p.title}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground md:text-xl">{p.summary}</p>
          {p.links.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
              {p.links.map((l) => (
                <li key={l.href}>
                  <ExternalLink href={l.href}>{l.label}</ExternalLink>
                </li>
              ))}
            </ul>
          )}
          {/* The facts a reader scans for first, up front rather than after the whole write-up. */}
          <dl className="mt-10 grid grid-cols-2 border-t lg:grid-cols-4 lg:border-b">
            {facts.map(({ term, detail }) => (
              <div key={term} className="border-b py-4 pr-6 lg:border-b-0">
                <dt className="text-sm text-muted-foreground">{term}</dt>
                <dd className="mt-1 text-[0.9375rem] leading-relaxed">{detail}</dd>
              </div>
            ))}
          </dl>
        </header>

        {p.model && (
          <div className="mt-8 md:mt-10">
            <RobotPanel model={p.model} />
          </div>
        )}

        {p.versions && (
          <div className="mt-8 md:mt-10">
            <VersionModel versions={p.versions} active={version} onSelect={setVersion} />
          </div>
        )}

        {/* A robot with a Navigation view drives its map there, so the map is not shown twice.
            With versions, the image sits in its version's tab beside the schematic. */}
        {p.image && !p.model && !p.versions && (
          <figure className="mt-8 md:mt-10">
            <img
              src={p.image.src}
              alt={p.image.alt}
              width={p.image.width}
              height={p.image.height}
              className={`border bg-card ${p.image.height > p.image.width ? "w-full max-w-xs" : "w-full"}`}
            />
            <figcaption className="mt-3 max-w-xl text-sm text-muted-foreground">{p.image.caption}</figcaption>
          </figure>
        )}

        <div className="mt-12 md:mt-16">
          <Part title={t("Overview", "Ringkasan")}>
            <div className="space-y-4">
              {p.overview.map((para) => (
                <p key={para}>{para}</p>
              ))}
            </div>
          </Part>

          <Part title={t("Highlights", "Sorotan")}>
            <ol className="-mt-3">
              {p.highlights.map((h, i) => (
                <li key={h} className="grid grid-cols-[2.25rem_1fr] border-b py-3 last:border-b-0">
                  <span className="text-sm leading-[1.7rem] font-medium tabular-nums text-signal">{String(i + 1).padStart(2, "0")}</span>
                  <span>{h}</span>
                </li>
              ))}
            </ol>
          </Part>

          {p.versions && (
            <Part title={t("Versions", "Versi")} wide>
              <ProjectVersions versions={p.versions} active={version} onSelect={setVersion} image={p.image} />
            </Part>
          )}

          {p.log && (
            <Part title={t("Progress log", "Catatan kemajuan")}>
              <ol className="-mt-3">
                {p.log.map((entry) => (
                  <li key={entry.text} className="grid gap-x-6 gap-y-1 border-b py-3 last:border-b-0 sm:grid-cols-[6rem_1fr]">
                    <span className="text-sm leading-[1.7rem] tabular-nums text-muted-foreground">{entry.date}</span>
                    <span>{entry.text}</span>
                  </li>
                ))}
              </ol>
            </Part>
          )}
        </div>

        <nav aria-label={t("More projects", "Proyek lain")} className="mt-4 grid gap-px border-t sm:grid-cols-2">
          {previous ? (
            <Link href={`/work/${previous.slug}`} className="group py-6 sm:pr-6">
              <span className="label flex items-center gap-2">
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                {t("Previous", "Sebelumnya")}
              </span>
              <span className="mt-2 block text-lg font-medium underline decoration-transparent underline-offset-4 transition-colors duration-150 group-hover:decoration-signal">
                {previous.title}
              </span>
            </Link>
          ) : (
            <span className="hidden sm:block" />
          )}
          {next && (
            <Link href={`/work/${next.slug}`} className={`group py-6 sm:border-l sm:border-t-0 sm:pl-6 sm:text-right ${previous ? "border-t" : ""}`}>
              <span className="label flex items-center gap-2 sm:justify-end">
                {t("Next", "Berikutnya")}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </span>
              <span className="mt-2 block text-lg font-medium underline decoration-transparent underline-offset-4 transition-colors duration-150 group-hover:decoration-signal">
                {next.title}
              </span>
            </Link>
          )}
        </nav>
      </article>
    </SiteLayout>
  );
}

/** One part of the write-up: its heading in a narrow column on wide screens, the text beside it at reading width
 * (`wide` lets a schematic use the full row). */
function Part({ title, wide, children }: { title: string; wide?: boolean; children: ReactNode }) {
  return (
    <section
      className={`grid gap-x-12 gap-y-4 border-t py-10 md:py-12 ${wide ? "lg:grid-cols-[13rem_minmax(0,1fr)]" : "lg:grid-cols-[13rem_minmax(0,42rem)]"}`}
    >
      <h2 className="text-xl font-medium tracking-tight lg:sticky lg:top-24 lg:self-start">{title}</h2>
      <div className="text-base leading-[1.7] md:text-[1.0625rem]">{children}</div>
    </section>
  );
}
