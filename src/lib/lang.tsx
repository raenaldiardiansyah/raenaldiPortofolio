import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "id";

/** Picks one of two texts. Both are written side by side, so neither language can be forgotten. */
export type Translate = (en: string, id: string) => string;

// The splash in index.html reads the same key, before this code has loaded.
const KEY = "lang";

function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "id") return saved;
  } catch {
    // Storage can be blocked; the browser's own language still decides.
  }
  return navigator.language.toLowerCase().startsWith("id") ? "id" : "en";
}

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: Translate } | null>(null);

/** The site's language: what the visitor chose last, or else the browser's. */
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>(initial);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = (l: Lang) => {
    set(l);
    try {
      localStorage.setItem(KEY, l);
    } catch {
      // Not remembered, but this visit still switches.
    }
  };
  return (
    <LangContext.Provider value={{ lang, setLang, t: (en, id) => (lang === "id" ? id : en) }}>{children}</LangContext.Provider>
  );
}

export function useLang() {
  const value = useContext(LangContext);
  if (!value) throw new Error("useLang needs a LangProvider above it");
  return value;
}
