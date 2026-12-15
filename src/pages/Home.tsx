import { useEffect, type ReactNode } from "react";
import { Link } from "wouter";
import { ArrowRight, Download, Mail } from "lucide-react";
import { projectsIn } from "../data/projects.id";
import { about, EMAIL, experience, GITHUB, intro, LINKEDIN, NAME, PLACE, skills } from "../data/profile";
import { buttonLook, ExternalLink, SiteLayout, StatusTag } from "../components/site-layout";
import { RobotPanel } from "../components/robot-panel";
import { CvDialog } from "../components/cv-dialog";
import { WorkList } from "../components/work-list";
import { Button } from "../components/ui/button";
import SyntraHero from "../components/ui/syntra-hero";
import { landHome } from "../lib/scroll";
import { useLang } from "../lib/lang";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="pt-20 md:pt-28">
      <h2 id={`${id}-title`} className="mb-6 max-w-2xl text-3xl font-medium leading-[1.15] tracking-tight md:mb-8 md:text-4xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function Home() {
  const { lang, t } = useLang();
  const current = projectsIn(lang).find((p) => p.status === "In development");

  // Runs after the first render, so the section a hash points at exists.
  useEffect(landHome, []);

  return (
    <SiteLayout>
      {/* The intro, with the stack of what I build beside it. Choosing the open stack goes to the skill list. */}
      <SyntraHero skillsTarget="#skills">
        <p className="rise text-sm text-muted-foreground">
          {NAME}, {PLACE[lang]}
        </p>
        <h1 className="rise mt-5 max-w-lg text-[2.5rem] font-medium leading-[1.08] tracking-[-0.025em] [animation-delay:60ms] lg:text-[3.25rem]">
          {t("Websites, robots, and the circuit boards inside them.", "Situs web, robot, dan papan sirkuit di dalamnya.")}
        </h1>
        <p className="rise mt-6 max-w-md text-lg leading-relaxed text-muted-foreground [animation-delay:120ms]">{intro[lang]}</p>
        <div className="rise mt-8 flex flex-wrap items-center gap-3 [animation-delay:180ms]">
          <Button asChild className={buttonLook.solid}>
            <a href="#work">
              {t("See the work", "Lihat karya")}
              <ArrowRight aria-hidden="true" />
            </a>
          </Button>
          <CvDialog>
            <Button variant="outline" className={buttonLook.outline}>
              <Download aria-hidden="true" />
              {t("Download CV", "Unduh CV")}
            </Button>
          </CvDialog>
        </div>
      </SyntraHero>

      {/* What is on the bench right now: the robot at full width, the words under it. */}
      {current && (
        <Section id="now" title={t("On the bench right now", "Sedang dikerjakan sekarang")}>
          {current.model && (
            <RobotPanel model={current.model} />
          )}
          <div className="mt-10 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_27rem]">
            <div>
              <StatusTag status={current.status} />
              <h3 className="mt-2 text-2xl font-medium tracking-tight">{current.title}</h3>
              <p className="mt-3 max-w-xl text-lg leading-relaxed text-muted-foreground">{current.summary}</p>
              <p className="mt-4 max-w-xl text-sm leading-relaxed">{current.stack.join(", ")}</p>
              <Link href={`/work/${current.slug}`} className="link mt-4 inline-flex h-11 items-center gap-2 font-medium">
                {t("Read the full write-up", "Baca cerita lengkapnya")}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            {current.log && (
              <ol className="border-t">
                {current.log.slice(0, 3).map((entry) => (
                  <li key={entry.text} className="grid grid-cols-[5rem_1fr] gap-x-4 border-b py-3 text-sm leading-6">
                    <span className="text-muted-foreground">{entry.date}</span>
                    <span>{entry.text}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </Section>
      )}

      <Section id="work" title={t("Selected work", "Karya pilihan")}>
        <WorkList />
      </Section>

      <Section id="about" title={t("The code and the circuit", "Kode dan rangkaiannya")}>
        <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
          <div className="space-y-4 text-lg leading-relaxed">
            {about.map((p, i) => (
              <p key={p.en} className={i ? "text-muted-foreground" : undefined}>
                {p[lang]}
              </p>
            ))}
          </div>
          <div>
            <h3 className="label">{t("Education and organisation", "Pendidikan dan organisasi")}</h3>
            <ol className="mt-3 border-t">
              {experience.map(({ period, title, org, points }) => (
                <li key={title.en} className="grid gap-x-6 gap-y-1 border-b py-4 sm:grid-cols-[9rem_1fr]">
                  <span className="text-sm leading-6 text-muted-foreground">{period[lang]}</span>
                  <span>
                    <span className="block font-medium">{title[lang]}</span>
                    <span className="block text-sm text-muted-foreground">{org[lang]}</span>
                    {points && (
                      <ul className="mt-2 list-disc space-y-0.5 pl-4 text-sm">
                        {points.map((p) => (
                          <li key={p.en}>{p[lang]}</li>
                        ))}
                      </ul>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div id="skills" className="pt-14">
          <h3 className="label">{t("Skills", "Keahlian")}</h3>
          <dl className="mt-3 grid border-t sm:grid-cols-2 sm:gap-x-14">
            {skills.map(({ group, items }) => (
              <div key={group.en} className="border-b py-4">
                <dt className="text-sm text-muted-foreground">{group[lang]}</dt>
                <dd className="mt-1 leading-relaxed">{items.map((s) => (typeof s === "string" ? s : s[lang])).join(", ")}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>

      <Section
        id="contact"
        title={t(
          "Need someone who can write the code and design the board?",
          "Butuh orang yang bisa menulis kode sekaligus merancang PCB-nya?",
        )}
      >
        <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
          {t("Email is the fastest way to reach me.", "Email adalah cara tercepat menghubungi saya.")}
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
          <Button asChild className={buttonLook.solid}>
            <a href={`mailto:${EMAIL}`}>
              <Mail aria-hidden="true" />
              {t("Send an email", "Kirim email")}
            </a>
          </Button>
          <ExternalLink href={LINKEDIN}>LinkedIn</ExternalLink>
          <ExternalLink href={GITHUB}>GitHub</ExternalLink>
        </div>
        <p className="mt-6 break-all text-sm text-muted-foreground">{EMAIL}</p>
      </Section>
    </SiteLayout>
  );
}
