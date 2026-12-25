import { useState, type FormEvent } from "react";
import { EMAIL, WEB3FORMS_KEY } from "../data/profile";
import { useLang } from "../lib/lang";

/** Sends a message without the visitor's own mail program, through Web3Forms (docs.web3forms.com). */
export function ContactForm() {
  const { t } = useLang();
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (state === "sending") return;
    const form = e.currentTarget;
    const { website, ...fields } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    // Only a bot fills in the field nobody can see: it is told what it wants to hear.
    if (website) return setState("sent");
    setState("sending");
    try {
      if (!WEB3FORMS_KEY) throw new Error("WEB3FORMS_KEY is empty: see src/data/profile.ts");
      const answer = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject: `Portfolio: ${fields.name}`, from_name: "Portfolio", ...fields }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!answer.ok || !(await answer.json()).success) throw new Error(`Web3Forms answered ${answer.status}`);
      form.reset();
      setState("sent");
    } catch (error) {
      console.error(error);
      setState("failed"); // what was typed stays in the form
    }
  };

  return (
    <form className="contact-form" onSubmit={send}>
      <label>
        {t("Name", "Nama")}
        <input name="name" autoComplete="name" required maxLength={80} />
      </label>
      <label>
        {t("Your email", "Email Anda")}
        <input name="email" type="email" autoComplete="email" required maxLength={120} />
      </label>
      <label className="wide">
        {t("Message", "Pesan")}
        <textarea name="message" rows={5} required maxLength={4000} />
      </label>
      <input name="website" className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="wide foot">
        <button type="submit" aria-disabled={state === "sending"}>
          {state === "sending" ? t("Sending…", "Mengirim…") : t("Send message", "Kirim pesan")}
        </button>
        <p role="status" data-state={state}>
          {state === "sent"
            ? t("Sent. I will answer by email.", "Terkirim. Saya balas lewat email.")
            : state === "failed"
              ? t(`Not sent. Try again, or write to ${EMAIL}.`, `Belum terkirim. Coba lagi, atau tulis ke ${EMAIL}.`)
              : t("Sent through Web3Forms.", "Dikirim lewat Web3Forms.")}
        </p>
      </div>
    </form>
  );
}

/** The address as text, with a button that copies it. */
export function CopyEmail() {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard?.writeText(EMAIL).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      () => {}, // refused by the browser: the address can still be selected
    );
  return (
    <button type="button" onClick={copy} aria-live="polite">
      {copied ? t("Copied", "Tersalin") : t("Copy address", "Salin alamat")}
    </button>
  );
}
