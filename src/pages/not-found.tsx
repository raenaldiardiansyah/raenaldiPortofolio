import { buttonLook, SiteLayout } from "../components/site-layout";
import { Button } from "../components/ui/button";
import { useLang } from "../lib/lang";

export default function NotFound() {
  const { t } = useLang();
  return (
    <SiteLayout>
      <section className="py-24 md:py-32">
        <p className="label">404</p>
        <h1 className="mt-5 text-4xl font-medium tracking-tight sm:text-5xl">{t("This page does not exist.", "Halaman ini tidak ada.")}</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
          {t("The link may be old, or the project may have moved.", "Tautannya mungkin sudah lama, atau proyeknya pindah.")}
        </p>
        <Button asChild className={`mt-8 ${buttonLook.solid}`}>
          <a href="/#work">{t("Back to all work", "Kembali ke semua karya")}</a>
        </Button>
      </section>
    </SiteLayout>
  );
}
