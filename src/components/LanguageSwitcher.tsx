import { setLanguage, useLanguage, type LanguageCode } from "../i18n";

export default function LanguageSwitcher() {
  const language = useLanguage();

  function changeLanguage(next: LanguageCode) {
    if (next === language) return;
    setLanguage(next);
  }

  return (
    <div className="language-switcher" role="group" aria-label={language === "fr" ? "Langue" : "اللغة"}>
      <button
        type="button"
        aria-pressed={language === "ar"}
        className={language === "ar" ? "active" : ""}
        onClick={() => changeLanguage("ar")}
      >
        العربية
      </button>
      <button
        type="button"
        aria-pressed={language === "fr"}
        className={language === "fr" ? "active" : ""}
        onClick={() => changeLanguage("fr")}
      >
        Français
      </button>
    </div>
  );
}
