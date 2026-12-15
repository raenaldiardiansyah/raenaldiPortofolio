import { useState } from "react";
import { Link } from "wouter";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { categories, type ProjectCategory } from "../data/projects";
import { CATEGORY, projectsIn } from "../data/projects.id";
import { useLang } from "../lib/lang";
import { StatusTag } from "./site-layout";

type Filter = "All" | ProjectCategory;

/**
 * Every project as one list. On wide screens the row under the pointer (or keyboard focus) is in the spotlight: the
 * others step back, and its screenshot and summary show beside the list. Each row links to the full write-up.
 */
export function WorkList() {
  const { lang, t } = useLang();
  const projects = projectsIn(lang);
  const [filter, setFilter] = useState<Filter>("All");
  const [slug, setSlug] = useState(projects[0].slug);
  const [pointing, setPointing] = useState(false);

  const filters: Filter[] = ["All", ...categories];
  const shown = projects.filter((p) => filter === "All" || p.category === filter);
  const lit = shown.find((p) => p.slug === slug) ?? shown[0];
  const name = (f: Filter) => (f === "All" ? t("All", "Semua") : t(f, CATEGORY[f]));

  return (
    <div>
      <div role="group" aria-label={t("Filter projects", "Saring proyek")} className="flex flex-wrap gap-x-6">
        {filters.map((f) => {
          const count = f === "All" ? projects.length : projects.filter((p) => p.category === f).length;
          const pressed = filter === f;
          return (
            <button
              key={f}
              type="button"
              aria-pressed={pressed}
              onClick={() => setFilter(f)}
              className={`relative inline-flex h-11 cursor-pointer items-center gap-1.5 text-sm transition-colors duration-150 ${
                pressed ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {name(f)}
              <span className="tabular-nums text-muted-foreground">{count}</span>
              {pressed && (
                <motion.span
                  layoutId="work-filter"
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-signal"
                  transition={{ type: "spring", bounce: 0, duration: 0.35 }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="grid gap-x-14 border-t lg:grid-cols-[minmax(0,1fr)_27rem]">
        <ol onPointerEnter={() => setPointing(true)} onPointerLeave={() => setPointing(false)}>
          {shown.map((p) => {
            const on = p === lit;
            return (
              <li key={p.slug} className="relative border-b">
                {on && (
                  <motion.span
                    layoutId="work-light"
                    aria-hidden="true"
                    className="absolute inset-0 hidden bg-spot lg:block"
                    transition={{ type: "spring", bounce: 0, duration: 0.35 }}
                  />
                )}
                <Link
                  href={`/work/${p.slug}`}
                  onPointerEnter={() => setSlug(p.slug)}
                  onFocus={() => setSlug(p.slug)}
                  className={`group relative grid gap-x-6 gap-y-2 py-5 transition-opacity duration-200 sm:grid-cols-[minmax(0,1fr)_auto] lg:px-4 lg:py-[1.125rem] ${
                    pointing && !on ? "lg:opacity-45" : ""
                  }`}
                >
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2 text-lg font-medium tracking-tight">
                      {p.title}
                      <ArrowRight
                        className={`size-4 shrink-0 translate-y-0.5 text-signal transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 ${
                          on ? "opacity-0 lg:opacity-100" : "opacity-0"
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                    {/* Beside the list on wide screens, so there it is only read out. */}
                    <span className="mt-1 block max-w-xl text-sm leading-relaxed text-muted-foreground lg:sr-only">{p.summary}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:flex-col sm:items-end lg:flex-row">
                    <StatusTag status={p.status} />
                    <span className="text-muted-foreground lg:w-32 lg:text-right">{p.timeline}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>

        {/* Same summary as in the rows, so screen readers skip it. */}
        <div aria-hidden="true" className="hidden pt-6 lg:block">
          <div className="sticky top-24">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={lit.slug}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
              >
                <div className="flex aspect-[16/10] items-center justify-center overflow-hidden border bg-card">
                  {lit.image ? (
                    <img
                      src={lit.image.src}
                      alt=""
                      width={lit.image.width}
                      height={lit.image.height}
                      className={`size-full ${lit.image.width > lit.image.height * 1.5 ? "object-cover object-top" : "object-contain p-4"}`}
                    />
                  ) : (
                    <span className="text-sm text-muted-foreground">{t("No screenshot yet", "Belum ada tangkapan layar")}</span>
                  )}
                </div>
                <p className="mt-4 leading-relaxed text-muted-foreground">{lit.summary}</p>
                <p className="mt-3 text-sm">
                  {lit.role} · {lit.stack.slice(0, 4).join(", ")}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
