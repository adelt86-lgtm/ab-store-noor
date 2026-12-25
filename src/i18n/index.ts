import { useEffect, useState } from "react";
import { ar } from "./ar";
import { fr } from "./fr";
import { platformTranslations } from "./platform";

export const LANGUAGES = { ar, fr } as const;
export type LanguageCode = keyof typeof LANGUAGES;

const STORAGE_KEY = "dzair-store-language";
const LANGUAGE_EVENT = "dzair-language-change";

export function getLanguage(): LanguageCode {
  if (typeof window === "undefined") return "ar";
  return window.localStorage.getItem(STORAGE_KEY) === "fr" ? "fr" : "ar";
}

export function getPlatformTranslations() {
  return platformTranslations[getLanguage()];
}

export function setLanguage(language: LanguageCode) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, language);
  document.documentElement.lang = language;
  document.documentElement.dir = LANGUAGES[language].dir;
  window.dispatchEvent(new CustomEvent<LanguageCode>(LANGUAGE_EVENT, { detail: language }));
}

export function useLanguage(): LanguageCode {
  const [language, setCurrentLanguage] = useState<LanguageCode>("ar");

  useEffect(() => {
    const initial = getLanguage();
    setCurrentLanguage(initial);
    document.documentElement.lang = initial;
    document.documentElement.dir = LANGUAGES[initial].dir;

    const onLanguageChange = (event: Event) => {
      const next = (event as CustomEvent<LanguageCode>).detail;
      if (next === "ar" || next === "fr") {
        setCurrentLanguage(next);
      } else {
        setCurrentLanguage(getLanguage());
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        const next = getLanguage();
        setCurrentLanguage(next);
        document.documentElement.lang = next;
        document.documentElement.dir = LANGUAGES[next].dir;
      }
    };

    window.addEventListener(LANGUAGE_EVENT, onLanguageChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(LANGUAGE_EVENT, onLanguageChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return language;
}
