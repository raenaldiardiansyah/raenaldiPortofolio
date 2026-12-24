// The page round every option n01 to n05 and round the project pages: skip link, header, main, and the dark footer the
// page slides off.
// Same items and behaviour as SiteLayout; the options restyle the header through --gutter and their own font.
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowUp, Download } from "lucide-react";
import { EMAIL, GITHUB, lead, LINKEDIN } from "../../../data/profile";
import { useLang, type Lang } from "../../../lib/lang";
import { CvDialog } from "../../cv-dialog";
import { ExternalLink } from "../../site-layout";
import "./shell.css";

const NAV = [
  { id: "work", label: { en: "Work", id: "Karya" } },
  { id: "about", label: { en: "About", id: "Tentang" } },
  { id: "contact", label: { en: "Contact", id: "Kontak" } },
] as const;

const LANGS: { id: Lang; short: string; name: string }[] = [
  { id: "id", short: "ID", name: "Bahasa Indonesia" },
  { id: "en", short: "EN", name: "English" },
];

/** The first sentence of the lead stands on the first screen, the second one in About. */
export function useLead() {
  const { lang } = useLang();
  const [first, second] = lead[lang].split(/(?<=\.) /);
  return { first, second };
}

function useCurrentSection() {
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setCurrent(e.target.id);
          else setCurrent((c) => (c === e.target.id ? null : c));
        }
      },
      { rootMargin: "-30% 0px -69% 0px" },
    );
    for (const { id } of NAV) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);
  return current;
}

/** On a page of its own (`back`) the links go to the home page, Work is the marked one, and an arrow leads back to it.
 *  `night`: the header lies over a dark part of the page. */
export function Shell({ id, back, night, children }: { id: string; back?: string; night?: boolean; children: ReactNode }) {
  const { lang, setLang, t } = useLang();
  const read = useCurrentSection();
  const current = back ? "work" : read;
  const home = back ? "/" : "";
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const read = () => setScrolled(window.scrollY > 0);
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);
  return (
    <div className={`shell-a ${id}`} data-night={night || undefined}>
      <div className="sa-page">
        <a href="#main" className="sa-skip">
          {t("Skip to content", "Lewati ke konten")}
        </a>
        <header className="sa-header" data-scrolled={scrolled || undefined}>
          {back && (
            <a href="/#work" className="sa-back" aria-label={back}>
              <ArrowLeft aria-hidden="true" />
              <span>{back}</span>
            </a>
          )}
          <a href={home || "#main"} className="sa-home">
            {/* The splash in index.html flies its own copy of this name here; keep the type settings in step. */}
            <span data-wordmark="">Raenaldi A. S.</span>
          </a>
          <div className="sa-tools">
            <nav aria-label={t("Main", "Utama")}>
              <ul>
                {NAV.map((n) => (
                  <li key={n.id}>
                    <a href={`${home}#${n.id}`} aria-current={current === n.id ? "location" : undefined}>
                      {n.label[lang]}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <CvDialog>
              <button type="button" className="sa-cv">
                <Download aria-hidden="true" />
                <span className="sr-only">{t("Download", "Unduh")}</span>
                CV
              </button>
            </CvDialog>
            <div role="group" aria-label={t("Language", "Bahasa")} className="sa-lang">
              {LANGS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  lang={l.id}
                  aria-label={`${l.short}, ${l.name}`}
                  aria-pressed={lang === l.id}
                  onClick={() => setLang(l.id)}
                >
                  {l.short}
                </button>
              ))}
            </div>
          </div>
        </header>
        <main id="main">{children}</main>
      </div>
      <RevealFooter home={home} />
    </div>
  );
}

// Copied from SiteLayout as it is (it is not exported there); only the links stay on this page.
function RevealFooter({ home }: { home: string }) {
  const { lang, t } = useLang();
  const links = "transition-colors duration-150 hover:text-signal";
  return (
    <footer className="sa-footer ink sticky bottom-0 z-0 -mt-8 flex min-h-svh flex-col bg-card">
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
                  <a href={`${home}#${item.id}`} className={links}>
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
