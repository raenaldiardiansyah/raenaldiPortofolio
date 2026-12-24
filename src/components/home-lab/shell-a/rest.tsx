// Everything under the projects: now, about, experience, skills, contact. The words are the same in n01 to n05; each
// option lays them out in its own style.css.
import type { ReactNode } from "react";
import { Link } from "wouter";
import { about, EMAIL, experience, GITHUB, languages, LINKEDIN, skills } from "../../../data/profile";
import { STATUS, projectsIn } from "../../../data/projects.id";
import { useLang } from "../../../lib/lang";
import { CvDialog } from "../../cv-dialog";
import { ExternalLink } from "../../site-layout";
import { useLead } from "./shell";
import "./rest.css";

type Name = "now" | "about" | "xp" | "skills" | "contact";

/** `moments`: something of the option's own, put at the end of a part. */
export function Rest({ moments = {} }: { moments?: Partial<Record<Name, ReactNode>> }) {
  const { lang, t } = useLang();
  const { second } = useLead();
  const now = projectsIn(lang).find((p) => p.status === "In development")!;
  return (
    <div className="rest">
      <Part name="now" extra={moments.now} title={t("Now", "Sekarang")}>
        <p className="lede">
          <b>{now.title}</b>{" "}
          <span>
            {t(now.status, STATUS[now.status])}. {now.log?.[0].date}: {now.log?.[0].text}
          </span>
        </p>
        <Link href={`/work/${now.slug}`} className="go">
          {t("Open project", "Buka proyek")}
        </Link>
      </Part>
      <Part name="about" extra={moments.about} id="about" title={t("About", "Tentang")}>
        {about.map((p) => (
          <p key={p.en}>{p[lang]}</p>
        ))}
        <p>{second}</p>
      </Part>
      <Part name="xp" extra={moments.xp} title={t("Experience", "Pengalaman")}>
        <ol>
          {experience.map((e) => (
            <li key={e.title.en}>
              <p className="when">{e.period[lang]}</p>
              <div className="what">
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
        </ol>
      </Part>
      <Part name="skills" extra={moments.skills} title={t("Skills", "Keahlian")}>
        <dl>
          {[...skills, { group: { en: "Languages", id: "Bahasa" }, items: languages }].map((g) => (
            <div key={g.group.en}>
              <dt>{g.group[lang]}</dt>
              <dd>{g.items.map((i) => (typeof i === "string" ? i : i[lang])).join(", ")}</dd>
            </div>
          ))}
        </dl>
      </Part>
      <Part name="contact" extra={moments.contact} id="contact" title={t("Contact", "Kontak")}>
        <p className="mail">
          <a href={`mailto:${EMAIL}`}>
            {EMAIL.split("@")[0]}
            <wbr />@{EMAIL.split("@")[1]}
          </a>
        </p>
        <ul>
          <li>
            <a href={`mailto:${EMAIL}`} className="send">
              {t("Send an email", "Kirim email")}
            </a>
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
      </Part>
    </div>
  );
}

function Part({ name, id, title, extra, children }: { name: Name; id?: string; title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className={`part-${name}`} aria-labelledby={`h-${name}`}>
      <h2 id={`h-${name}`}>{title}</h2>
      <div className="body">{children}</div>
      {extra}
    </section>
  );
}
