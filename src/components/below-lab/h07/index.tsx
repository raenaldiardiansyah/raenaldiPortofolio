import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { about, EMAIL, experience, GITHUB, languages, LINKEDIN, role, skills, WEB3FORMS_KEY } from "../../../data/profile";
import { STATUS, projectsIn } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { ContactForm, CopyEmail } from "../../contact-form";
import { CvDialog } from "../../cv-dialog";
import { useLead } from "../../home-lab/shell-a/shell";
import { ExternalLink } from "../../site-layout";
import "./style.css";

type Name = "now" | "about" | "xp" | "skills";

export default function H07() {
  const { lang, t } = useLang();
  const { second } = useLead();
  const now = projectsIn(lang).find((p) => p.status === "In development")!;
  const [open, setOpen] = useState<Name | null>(() => (location.hash === "#about" ? "about" : "now"));
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef(0);

  // After the other drawer has closed, bring the opened one back into view if it slid away.
  const show = (name: Name, block: ScrollLogicalPosition) => {
    setOpen(name);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => root.current?.querySelector(`[data-name="${name}"]${block === "start" ? "" : " h2"}`)?.scrollIntoView({ block }), 320);
  };

  // The header's About link must land on an open drawer.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest('a[href$="#about"]')) show("about", "start");
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      clearTimeout(timer.current);
    };
  }, []);

  const drawer = (name: Name, title: string, summary: string, children: ReactNode, id?: string) => {
    const on = open === name;
    return (
      <section id={id} className="h07-drawer" data-name={name} data-open={on || undefined} aria-labelledby={`h07-${name}`}>
        <h2>
          <button type="button" className="h07-front" aria-expanded={on} aria-controls={`h07-in-${name}`} onClick={() => (on ? setOpen(null) : show(name, "nearest"))}>
            <span className="h07-title" id={`h07-${name}`}>{title}</span>
            <span className="h07-sum">{summary}</span>
            <span className="h07-handle" aria-hidden="true" />
          </button>
        </h2>
        <div className="h07-slide" id={`h07-in-${name}`} inert={!on}>
          <div className="h07-clip">
            <div className={`h07-inside h07-${name}`}>{children}</div>
          </div>
        </div>
      </section>
    );
  };

  return (
    <div className="h07" ref={root}>
      {drawer(
        "now",
        t("Now", "Sekarang"),
        now.title,
        <>
          <div>
            <h3>{now.title}</h3>
            <p>
              {t(now.status, STATUS[now.status])}. {now.log?.[0].date}: {now.log?.[0].text}
            </p>
          </div>
          <Link href={`/work/${now.slug}`} className="h07-btn">
            {t("Open project", "Buka proyek")}
          </Link>
        </>,
      )}
      {drawer(
        "about",
        t("About", "Tentang"),
        role[lang],
        <>
          {about.map((p) => (
            <p key={p.en}>{p[lang]}</p>
          ))}
          <p>{second}</p>
        </>,
        "about",
      )}
      {drawer(
        "xp",
        t("Experience", "Pengalaman"),
        experience.map((e) => e.title[lang]).join(", "),
        <ol>
          {experience.map((e) => (
            <li key={e.title.en}>
              <p className="h07-when">{e.period[lang]}</p>
              <div>
                <h3>{e.title[lang]}</h3>
                <p>{e.org[lang]}</p>
              </div>
              {e.points && (
                <ul>
                  {e.points.map((p) => (
                    <li key={p.en}>{p[lang]}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>,
      )}
      {drawer(
        "skills",
        t("Skills", "Keahlian"),
        [...skills.map((g) => g.group[lang]), t("Languages", "Bahasa")].join(", "),
        <dl>
          {[...skills, { group: { en: "Languages", id: "Bahasa" }, items: languages }].map((g) => (
            <div key={g.group.en}>
              <dt>{g.group[lang]}</dt>
              <dd>{g.items.map((i) => (typeof i === "string" ? i : i[lang])).join(", ")}</dd>
            </div>
          ))}
        </dl>,
      )}
      <section id="contact" className="h07-drawer h07-contact" aria-labelledby="h07-contact">
        <h2 className="h07-title" id="h07-contact">
          {t("Contact", "Kontak")}
        </h2>
        <div>
          <p className="h07-mail">
            {EMAIL.split("@")[0]}
            <wbr />@{EMAIL.split("@")[1]}
          </p>
          {WEB3FORMS_KEY && <ContactForm />}
          <ul>
            <li>
              <CopyEmail />
            </li>
            <li>
              <ExternalLink href={LINKEDIN}>LinkedIn</ExternalLink>
            </li>
            <li>
              <ExternalLink href={GITHUB}>GitHub</ExternalLink>
            </li>
            <li>
              <CvDialog>
                <button type="button">{t("Download CV", "Unduh CV")}</button>
              </CvDialog>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
