import { useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { CV } from "../data/profile";
import cvPages from "../data/cv-pages.json";
import { useLang, type Lang } from "../lib/lang";
import { buttonLook } from "./site-layout";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";

/** Opens a preview of the CV before it downloads, like a print preview: every page, which language, and the file size. */
export function CvDialog({ children }: { children: ReactNode }) {
  const { lang, t } = useLang();
  const [cvLang, setCvLang] = useState<Lang>(lang);
  const file = cvPages[cvLang];

  return (
    <Dialog onOpenChange={(open) => open && setCvLang(lang)}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="flex max-h-[92svh] max-w-3xl flex-col gap-0 rounded-none p-0 sm:rounded-none">
        <div className="border-b p-5 pr-14 sm:p-6 sm:pr-14">
          <DialogTitle className="text-xl font-medium tracking-tight">{t("Download CV", "Unduh CV")}</DialogTitle>
          <DialogDescription className="mt-1">
            {t(
              `ATS-friendly PDF, A4, ${file.pages.length} pages, ${Math.round(file.bytes / 1024)} KB.`,
              `PDF ramah ATS, A4, ${file.pages.length} halaman, ${Math.round(file.bytes / 1024)} KB.`,
            )}
          </DialogDescription>
          <div role="radiogroup" aria-label={t("CV language", "Bahasa CV")} className="mt-4 inline-grid grid-cols-2 border">
            {(["en", "id"] as const).map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={cvLang === l}
                onClick={() => setCvLang(l)}
                className={`h-10 px-4 text-sm transition-colors duration-150 ${
                  cvLang === l ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {l === "en" ? "English" : "Bahasa Indonesia"}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-muted p-4 sm:p-6">
          <ol className="grid gap-4 sm:grid-cols-2">
            {file.pages.map((src, i) => (
              <li key={src}>
                <img
                  src={src}
                  alt={t(`Page ${i + 1} of the CV`, `Halaman ${i + 1} CV`)}
                  width={file.width}
                  height={file.height}
                  className="w-full border bg-white shadow-sm"
                />
                <p className="mt-2 text-center text-xs text-muted-foreground tabular-nums">
                  {i + 1} / {file.pages.length}
                </p>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t p-4 sm:px-6">
          <Button asChild variant="outline" className={buttonLook.outline}>
            <a href={CV[cvLang]} target="_blank" rel="noreferrer">
              {t("Open in a new tab", "Buka di tab baru")}
            </a>
          </Button>
          <Button asChild className={buttonLook.solid}>
            <a href={CV[cvLang]} download>
              <Download aria-hidden="true" />
              {t("Download PDF", "Unduh PDF")}
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
