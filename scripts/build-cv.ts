// Builds the CV in both languages from the site's own data: `npm run cv`, after changing anything in src/data.
// Made for applicant tracking systems: one column, real text, plain section names, no icons, tables or images.
// Printed with the Chrome on this machine; set CHROME if it is installed elsewhere.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { projectsIn } from "../src/data/projects.id.ts";
import { CV, EMAIL, experience, GITHUB, intro, languages, LINKEDIN, NAME, PHONE, PLACE, skills, WEBSITE } from "../src/data/profile.ts";

const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const HEADINGS = {
  en: { summary: "Summary", education: "Education", work: "Experience", projects: "Projects", organisation: "Organisation", skills: "Skills", languages: "Languages", stack: "Technologies", link: "Link" },
  id: { summary: "Ringkasan", education: "Pendidikan", work: "Pengalaman", projects: "Proyek", organisation: "Organisasi", skills: "Keahlian", languages: "Bahasa", stack: "Teknologi", link: "Tautan" },
};
// The list is in order of importance: earlier projects get more room, and the whole CV stays within two pages.
const bulletsFor = (i: number) => (i < 2 ? 3 : i < 5 ? 2 : 1);

const esc = (s: string) => s.replace(/–/g, "-").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
// Plain hyphens and "Present" are what parsers read dates by.
// A range within one year gets the year on both ends ("Apr - Aug 2026" becomes "Apr 2026 - Aug 2026"), so parsers read both dates.
const date = (s: string) =>
  esc(s.replace(/ — /g, " - ").replace(/\bnow\b/i, "Present").replace(/^(\p{L}{3}) - (\p{L}{3}) (\d{4})$/u, "$1 $3 - $2 $3"));

function page(lang: "en" | "id") {
  const h = HEADINGS[lang];
  const entry = (title: string, when: string, org: string, rest = "") =>
    `<article><p><strong>${esc(title)}</strong> | ${date(when)}</p><p>${esc(org)}</p>${rest}</article>`;
  const of = (kind: (typeof experience)[number]["kind"]) =>
    experience
      .filter((e) => e.kind === kind)
      .map((e) => entry(e.title[lang], e.period[lang], e.org[lang], e.points ? `<ul>${e.points.map((b) => `<li>${esc(b[lang])}</li>`).join("")}</ul>` : ""))
      .join("");
  const work = projectsIn(lang)
    .map((p, i) =>
      entry(
        p.title,
        p.timeline,
        `${p.role}. ${(p.cvContext ?? p.context).replace(/\.$/, "")}.`,
        `<ul>${p.highlights.slice(0, bulletsFor(i)).map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
         <p>${h.stack}: ${esc(p.stack.join(", "))}</p>
         ${p.links[0] ? `<p>${h.link}: <a href="${p.links[0].href}">${esc(bare(p.links[0].href))}</a></p>` : ""}`,
      ),
    )
    .join("");
  const groups = skills
    .map(({ group, items }) => `<p><strong>${esc(group[lang])}:</strong> ${esc(items.map((s) => (typeof s === "string" ? s : s[lang])).join(", "))}</p>`)
    .join("");

  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${NAME} - CV</title><style>
    @page { size: A4; margin: 12mm 16mm; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font: 10pt/1.3 Arial, Helvetica, sans-serif; color: #16181d; }
    a { color: inherit; text-decoration: none; }
    h1 { font-size: 19pt; line-height: 1.2; }
    h2 { font-size: 11.5pt; margin: 8pt 0 3pt; padding-bottom: 2.5pt; border-bottom: 0.75pt solid #16181d; break-after: avoid; }
    article { margin-bottom: 6pt; break-inside: avoid; }
    ul { padding-left: 13pt; margin: 2pt 0; }
    .contact { margin-top: 3pt; }
    .contact a { white-space: nowrap; } /* an address never breaks across lines, so it reads as one in plain text */
  </style></head><body>
    <h1>${NAME}</h1>
    <p class="contact">${esc(PLACE[lang])} | <a href="tel:+62${PHONE.slice(1)}">+62 ${PHONE.slice(1, 4)}-${PHONE.slice(4, 8)}-${PHONE.slice(8)}</a> | <a href="mailto:${EMAIL}">${EMAIL}</a> | <a href="${LINKEDIN}">${bare(LINKEDIN)}</a> | <a href="${GITHUB}">${bare(GITHUB)}</a> | <a href="${WEBSITE}">${bare(WEBSITE)}</a></p>
    <h2>${h.summary}</h2><p>${esc(intro[lang])}</p>
    <h2>${h.education}</h2>${of("education")}
    <h2>${h.skills}</h2>${groups}
    <h2>${h.work}</h2>${of("work")}
    <h2>${h.projects}</h2>${work}
    <h2>${h.organisation}</h2>${of("organisation")}
    <h2>${h.languages}</h2><p>${esc(languages.map((l) => l[lang]).join(", "))}</p>
  </body></html>`;
}

const temp = mkdtempSync(join(tmpdir(), "cv-"));
mkdirSync("public/cv", { recursive: true });
for (const lang of ["en", "id"] as const) {
  const html = join(temp, `${lang}.html`);
  const pdf = resolve(`public${CV[lang]}`);
  writeFileSync(html, page(lang));
  execFileSync(CHROME, ["--headless", `--user-data-dir=${join(temp, "profile")}`, "--no-pdf-header-footer", `--print-to-pdf=${pdf}`, pathToFileURL(html).href], { stdio: "ignore" });
  console.log(pdf);
}
// Page images and sizes for the download dialog's preview (needs Python with PyMuPDF and Pillow).
execFileSync("python", ["-W", "ignore", "scripts/cv-preview.py", ...(["en", "id"] as const).map((l) => `${l}=public${CV[l]}`)], { stdio: "inherit" });
try {
  rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
} catch {
  // Chrome can hold its profile open a moment longer; the system clears its temp folder itself.
}
