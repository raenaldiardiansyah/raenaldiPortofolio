import { useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { ArrowLeft, ArrowUp, ArrowUpRight, Download } from "lucide-react";
import type { ProjectStatus } from "../data/projects";
import { STATUS } from "../data/projects.id";
import { EMAIL, GITHUB, LINKEDIN } from "../data/profile";
import { useLang, type Lang } from "../lib/lang";
import { CvDialog } from "./cv-dialog";

const NAV = [
  { id: "work", label: { en: "Work", id: "Karya" } },
  { id: "about", label: { en: "About", id: "Tentang" } },
  { id: "contact", label: { en: "Contact", id: "Kontak" } },
] as const;

type SectionId = (typeof NAV)[number]["id"];

/** Shared look for the site's two button kinds; pass to shadcn's Button through className. */
export const buttonLook = {
  solid: "h-11 rounded-none border-foreground bg-foreground px-5 text-background transition-colors duration-150 hover:border-signal hover:bg-signal",
  outline: "h-11 rounded-none border-border bg-background px-5 transition-colors duration-150 hover:border-foreground",
};

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  const { t } = useLang();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1">
      {children}
      <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
      <span className="sr-only">{t("(opens in a new tab)", "(terbuka di tab baru)")}</span>
    </a>
  );
}

// Status is always written out; the dot only adds emphasis for work in progress.
export function StatusTag({ status }: { status: ProjectStatus }) {
  const { t } = useLang();
  const active = status === "In development";
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm">
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${active ? "bg-signal" : "border border-muted-foreground"}`}
      />
      <span className={active ? "text-foreground" : "text-muted-foreground"}>{t(status, STATUS[status])}</span>
    </span>
  );
}

const LANGS: { id: Lang; short: string; name: string }[] = [
  { id: "id", short: "ID", name: "Bahasa Indonesia" },
  { id: "en", short: "EN", name: "English" },
];

function LanguageSwitch() {
  const { lang, setLang, t } = useLang();
  return (
    <div role="group" aria-label={t("Language", "Bahasa")} className="flex">
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          lang={l.id}
          aria-label={`${l.short}, ${l.name}`}
          aria-pressed={lang === l.id}
          onClick={() => setLang(l.id)}
          className={`inline-flex h-11 min-w-10 cursor-pointer items-center justify-center text-sm transition-colors duration-150 ${
            lang === l.id
              ? "font-medium underline decoration-signal decoration-2 underline-offset-[6px]"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}

// Which section of the home page is being read, so the nav can mark it.
function useCurrentSection(enabled: boolean) {
  const [current, setCurrent] = useState<SectionId | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setCurrent(entry.target.id as SectionId);
          else setCurrent((c) => (c === entry.target.id ? null : c));
        }
      },
      // A section counts as current while it crosses a line just under the header.
      { rootMargin: "-30% 0px -69% 0px" },
    );
    for (const { id } of NAV) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [enabled]);
  return current;
}

/**
 * `section` pins the marked nav item (project pages belong to Work); without it the nav follows the scroll.
 * The page is two layers: the white site on top, and a full-screen dark footer behind it that the page slides off
 * at the end of the scroll.
 */
/** `back` puts a link back to the list in the sticky header, so a long page can be left without scrolling up. */
export function SiteLayout({
  children,
  section,
  back,
}: {
  children: ReactNode;
  section?: SectionId;
  back?: { href: string; label: string };
}) {
  const { lang, t } = useLang();
  const scrolled = useCurrentSection(!section);
  const current = section ?? scrolled;

  return (
    // Clipped sideways because the hero runs the full window width, scrollbar included.
    <div className="min-h-screen overflow-x-clip">
      <div className="relative z-10 min-h-screen rounded-b-[2rem] bg-background">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
        >
          {t("Skip to content", "Lewati ke konten")}
        </a>

        <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-sm">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-5 sm:px-8">
            <div className="flex items-center gap-1 sm:gap-3">
              {back && (
                // Icon only on phones, where the wordmark and the switches fill the row.
                <a
                  href={back.href}
                  aria-label={back.label}
                  className="-ml-3 inline-flex h-11 min-w-11 items-center justify-center gap-2 px-3 text-sm text-muted-foreground transition-colors hover:text-foreground sm:border-r sm:pr-4"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{back.label}</span>
                </a>
              )}
              <a href="/" className="inline-flex h-11 items-center transition-colors hover:text-signal">
                {/* The splash in index.html flies its own copy of this name here; keep the type settings in step. */}
                <span data-wordmark="" className="block whitespace-nowrap text-lg font-semibold leading-none tracking-[-0.025em]">
                  Raenaldi A. S.
                </span>
              </a>
            </div>
            <div className="flex items-center gap-2 sm:gap-4">
              {/* Phones have no room for this beside the language switch; the footer carries the same links. */}
              <nav aria-label={t("Main", "Utama")} className="hidden sm:block">
                <ul className="flex items-center">
                  {NAV.map((item) => {
                    const active = current === item.id;
                    return (
                      <li key={item.id}>
                        <a
                          href={`/#${item.id}`}
                          aria-current={active ? "location" : undefined}
                          className={`relative inline-flex h-11 items-center px-3 text-sm transition-colors duration-150 hover:text-foreground ${
                            active ? "text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {item.label[lang]}
                          {active && (
                            <motion.span
                              layoutId="nav-marker"
                              aria-hidden="true"
                              className="absolute inset-x-3 bottom-1.5 h-0.5 bg-signal"
                              transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
                            />
                          )}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
              <CvDialog>
                <button
                  type="button"
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 px-2 text-sm font-medium transition-colors duration-150 hover:text-signal"
                >
                  <Download className="size-4" aria-hidden="true" />
                  <span className="sr-only">{t("Download", "Unduh")}</span>
                  CV
                </button>
              </CvDialog>
              <LanguageSwitch />
            </div>
          </div>
        </header>

        <main id="main" className="mx-auto max-w-6xl px-5 pb-24 sm:px-8 md:pb-32">
          {children}
        </main>
      </div>

      <RevealFooter />
    </div>
  );
}

/** The second layer: pinned to the bottom of the screen behind the page, full height, uncovered as the page scrolls away. */
function RevealFooter() {
  const { lang, t } = useLang();
  // One scale: 14px labels and meta, 16px body and links, and the wordmark sized to span the column.
  const links = "transition-colors duration-150 hover:text-signal";
  return (
    // Pulled up under the page's rounded corners, so the corners show the footer's dark rather than white.
    // min-h, not h: on short screens a fixed height let the wordmark ride up over the links and swallow their clicks.
    <footer className="ink sticky bottom-0 z-0 -mt-8 flex min-h-svh flex-col bg-card">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between px-5 pb-8 pt-24 sm:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-[minmax(0,1fr)_10rem_10rem] md:gap-12">
          <div className="col-span-2 md:col-span-1">
            <p className="label">Raenaldi A. S.</p>
            <p className="mt-4 max-w-sm text-base leading-relaxed text-muted-foreground">
              {t(
                "Circuit boards, firmware, and the web apps that control them. Computer Engineering, Telkom University.",
                "Papan sirkuit, firmware, dan web yang mengendalikannya. Teknik Komputer, Telkom University.",
              )}
            </p>
          </div>
          <nav aria-label="Footer">
            <p className="label">{t("Site", "Situs")}</p>
            <ul className="mt-4 space-y-2.5 text-base">
              {NAV.map((item) => (
                <li key={item.id}>
                  <a href={`/#${item.id}`} className={links}>
                    {item.label[lang]}
                  </a>
                </li>
              ))}
              <li>
                <CvDialog>
                  <button type="button" className={`cursor-pointer ${links}`}>
                    {t("Download CV", "Unduh CV")}
                  </button>
                </CvDialog>
              </li>
            </ul>
          </nav>
          <div>
            <p className="label">{t("Elsewhere", "Di tempat lain")}</p>
            <ul className="mt-4 space-y-2.5 text-base">
              <li>
                <ExternalLink href={GITHUB}>GitHub</ExternalLink>
              </li>
              <li>
                <ExternalLink href={LINKEDIN}>LinkedIn</ExternalLink>
              </li>
              <li>
                <a href={`mailto:${EMAIL}`} className="link">
                  Email
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div>
          <p
            aria-hidden="true"
            className="pointer-events-none -ml-[0.05em] select-none whitespace-nowrap text-[min(calc((100vw-4rem)*0.27),18.75rem)] font-semibold leading-[0.78] tracking-[-0.05em] text-foreground"
          >
            Raenaldi
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t pt-5 text-sm text-muted-foreground">
            <p>© 2026 Raenaldi Ardiansyah Sidik</p>
            <a href="#main" className={`inline-flex h-11 items-center gap-1.5 ${links}`}>
              {t("Back to top", "Kembali ke atas")}
              <ArrowUp className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
