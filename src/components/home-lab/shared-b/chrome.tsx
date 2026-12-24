// Header, page layer and reveal footer of options n06 to n10: SiteLayout's, full width, with a header that stays clear
// while the first screen is under it.
import { useEffect, useState, type ReactNode } from "react";
import { ArrowUp, Download } from "lucide-react";
import { EMAIL, GITHUB, lead, LINKEDIN } from "../../../data/profile";
import { useLang, type Lang } from "../../../lib/lang";
import { CvDialog } from "../../cv-dialog";
import { ExternalLink } from "../../site-layout";
import "./chrome.css";

const NAV = [
  { id: "work", label: { en: "Work", id: "Karya" } },
  { id: "about", label: { en: "About", id: "Tentang" } },
  { id: "contact", label: { en: "Contact", id: "Kontak" } },
] as const;
const LANGS: { id: Lang; short: string; name: string }[] = [
  { id: "id", short: "ID", name: "Bahasa Indonesia" },
  { id: "en", short: "EN", name: "English" },
];

/** What he does, in one sentence: the first of the site's lead. */
export const what = (lang: Lang) => `${lead[lang].split(". ")[0]}.`;

/** `first` is the opening section; the header turns solid with the first pixel of scroll. `dark`: the scene behind is at night. */
export function Page({ id, first, dark, children }: { id: string; first: ReactNode; dark?: boolean; children: ReactNode }) {
  const { lang, setLang, t } = useLang();
  const [solid, setSolid] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    const look = () => {
      setSolid(window.scrollY > 0);
      const line = window.innerHeight * 0.3;
      setCurrent(
        NAV.find((n) => {
          const r = document.getElementById(n.id)?.getBoundingClientRect();
          return r && r.top <= line && r.bottom > line;
        })?.id ?? null,
      );
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, []);
  return (
    <div className={`${id} hb`}>
      <div className="hb-page">
        <a href="#main" className="hb-skip">
          {t("Skip to content", "Lewati ke konten")}
        </a>
        <header className="hb-head" data-solid={solid || undefined} data-dark={dark || undefined}>
          <a href="/" className="hb-mark">
            <span data-wordmark="">Raenaldi A. S.</span>
          </a>
          <div className="hb-tools">
            <nav aria-label={t("Main", "Utama")}>
              {NAV.map((n) => (
                <a key={n.id} href={`#${n.id}`} aria-current={current === n.id ? "location" : undefined}>
                  {n.label[lang]}
                </a>
              ))}
            </nav>
            <CvDialog>
              <button type="button" className="hb-cv">
                <Download aria-hidden="true" />
                <span className="sr-only">{t("Download", "Unduh")}</span>
                CV
              </button>
            </CvDialog>
            <div role="group" aria-label={t("Language", "Bahasa")} className="hb-lang">
              {LANGS.map((l) => (
                <button key={l.id} type="button" lang={l.id} aria-label={`${l.short}, ${l.name}`} aria-pressed={lang === l.id} onClick={() => setLang(l.id)}>
                  {l.short}
                </button>
              ))}
            </div>
          </div>
        </header>
        <main id="main">
          {first}
          {children}
        </main>
      </div>
      <Footer />
    </div>
  );
}

/** Goes into a Stage's `fallback`: the soft shadow while three loads, the project's picture when there is no WebGL. */
export function Hold({ image, className }: { image: string; className: string }) {
  return (
    <div className={`hb-hold ${className}`}>
      <i />
      <img src={image} alt="" />
    </div>
  );
}

function Footer() {
  const { lang, t } = useLang();
  const links = "transition-colors duration-150 hover:text-signal";
  return (
    <footer className="ink sticky bottom-0 z-0 -mt-8 flex min-h-svh flex-col bg-card">
      <div className="hb-foot flex w-full flex-1 flex-col justify-between pb-8 pt-24">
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
              {NAV.map((n) => (
                <li key={n.id}>
                  <a href={`#${n.id}`} className={links}>
                    {n.label[lang]}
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

/** Project names as they fit a row of eight. */
export const short = (title: string) => title.replace(" Insight Dashboard", "");
