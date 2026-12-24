// The calm half of the page, from the site's data. The markup is the same in n06 to n10; each option lays it out itself.
import { ChevronDown, Download } from "lucide-react";
import { useState, type ReactNode } from "react";
import { about, EMAIL, experience, GITHUB, languages, LINKEDIN, skills } from "../../../data/profile";
import { CATEGORY, projectsIn, STATUS } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { CvDialog } from "../../cv-dialog";
import { ExternalLink } from "../../site-layout";

/** `aside`: the option's own picture beside the words. */
export function Now({ aside }: { aside?: ReactNode }) {
  const { t, lang } = useLang();
  const [amr, other] = projectsIn(lang).filter((p) => p.status === "In development");
  return (
    <section className="rs rs-now">
      <h2>{t("Now", "Sekarang")}</h2>
      <div className="rs-body">
        <h3>
          <a href={`/work/${amr.slug}`}>{amr.title}</a>
        </h3>
        <ol className="rs-log">
          {amr.log!.slice(0, 3).map((l) => (
            <li key={l.text} className="row">
              <span className="k">{l.date}</span>
              <p className="v">{l.text}</p>
            </li>
          ))}
        </ol>
        <p className="rs-also">
          <a href={`/work/${other.slug}`}>{other.title}</a>, {t(other.status, STATUS[other.status]).toLowerCase()}
        </p>
      </div>
      {aside}
    </section>
  );
}

export function About({ aside }: { aside?: ReactNode }) {
  const { t, lang } = useLang();
  return (
    <section id="about" className="rs rs-about">
      <h2>{t("About", "Tentang")}</h2>
      <div className="rs-body">
        <p className="big">{about[0][lang]}</p>
        <p className="more">{about[1][lang]}</p>
      </div>
      {aside}
    </section>
  );
}

/** A row that opens and shuts, or one that always lies open. */
const Row = ({ fold, open, k, children, title }: { fold?: boolean; open?: boolean; k: ReactNode; title: ReactNode; children?: ReactNode }) =>
  fold && children ? (
    <details className="row" open={open}>
      <summary>
        <span className="t">{title}</span>
        <span className="k">{k}</span>
        <ChevronDown aria-hidden="true" />
      </summary>
      <div className="v">{children}</div>
    </details>
  ) : (
    <div className="row">
      <p className="k">{k}</p>
      <div className="v">
        <h3 className="t">{title}</h3>
        {children}
      </div>
    </div>
  );

export function Experience({ fold }: { fold?: boolean }) {
  const { t, lang } = useLang();
  return (
    <section className="rs rs-exp">
      <h2>{t("Experience", "Pengalaman")}</h2>
      <div className="rs-body">
        {experience.map((e, i) => (
          <Row key={e.title.en} fold={fold} open={i === 0} k={e.period[lang].replace(" — ", t(" to ", " sampai "))} title={e.title[lang]}>
            <p className="org">{e.org[lang]}</p>
            {e.points && (
              <ul>
                {e.points.map((p) => (
                  <li key={p.en}>{p[lang]}</li>
                ))}
              </ul>
            )}
          </Row>
        ))}
      </div>
    </section>
  );
}

/** `fold`: every group opens and shuts; on a wide screen they start open. */
export function Skills({ fold, aside }: { fold?: boolean; aside?: ReactNode }) {
  const { t, lang } = useLang();
  const rows = [
    ...skills.map((g) => [g.group[lang], g.items.map((i) => (typeof i === "string" ? i : i[lang]))] as const),
    [t("Languages", "Bahasa"), languages.map((l) => l[lang])] as const,
  ];
  const [wide] = useState(() => window.innerWidth >= 1024);
  if (fold)
    return (
      <section className="rs rs-skills">
        <h2>{t("Skills", "Keahlian")}</h2>
        <div className="rs-body">
          {rows.map(([group, items]) => (
            <Row key={group} fold open={wide} k="" title={group}>
              {items.join(", ")}
            </Row>
          ))}
        </div>
      </section>
    );
  return (
    <section className="rs rs-skills">
      <h2>{t("Skills", "Keahlian")}</h2>
      <dl className="rs-body">
        {rows.map(([group, items]) => (
          <div key={group} className="row">
            <dt className="k">{group}</dt>
            <dd className="v">
              {items.map((x, i) => (
                <span key={x}>
                  {x}
                  {i < items.length - 1 && <i>, </i>}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      {aside}
    </section>
  );
}

export function Contact({ aside }: { aside?: ReactNode }) {
  const { t } = useLang();
  return (
    <section id="contact" className="rs rs-contact">
      <h2>{t("Contact", "Kontak")}</h2>
      <div className="rs-body">
        <a className="mail" href={`mailto:${EMAIL}`}>
          {EMAIL}
        </a>
        <p className="also">
          <ExternalLink href={GITHUB}>GitHub</ExternalLink>
          <ExternalLink href={LINKEDIN}>LinkedIn</ExternalLink>
          <CvDialog>
            <button type="button" className="link">
              <Download aria-hidden="true" />
              {t("Download CV", "Unduh CV")}
            </button>
          </CvDialog>
        </p>
      </div>
      {aside}
    </section>
  );
}

/** All eight as plain links: for reading, for search engines, and for a page without 3D. */
export function AllProjects({ id }: { id?: string }) {
  const { t, lang } = useLang();
  return (
    <section id={id} className="rs rs-all">
      <h2>{t("All eight", "Kedelapan proyek")}</h2>
      <ul className="rs-body">
        {projectsIn(lang).map((p) => (
          <li key={p.slug}>
            <a href={`/work/${p.slug}`}>
              <img src={p.image!.src} alt="" width={p.image!.width} height={p.image!.height} loading="lazy" />
              <span className="t">{p.title}</span>
              <span className="k">
                {lang === "id" ? CATEGORY[p.category] : p.category}, {p.year}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
