"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { getDashboardLocale } from "@/lib/dashboardTranslations";
import { translatePublicText } from "@/lib/publicTranslations";

const PublicLanguageContext = createContext("en");
const supportedLanguages = ["en", "ne", "hi"];

export function PublicLanguageProvider({ children }) {
  const [language, setLanguage] = useState("en");

  useEffect(() => {
    let active = true;
    let latestRequest = 0;
    const controller = new AbortController();

    async function loadLanguage() {
      const requestId = ++latestRequest;
      try {
        const response = await fetch("/api/auth/settings/public", {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Unable to load public language settings.");
        }
        if (active && requestId === latestRequest) {
          setLanguage(supportedLanguages.includes(result.language) ? result.language : "en");
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Public language settings load failed:", error);
        }
      }
    }

    function handleSettingsUpdate(event) {
      const nextLanguage = event.detail?.language;
      if (supportedLanguages.includes(nextLanguage)) {
        latestRequest += 1;
        setLanguage(nextLanguage);
      }
    }

    loadLanguage();
    const intervalId = window.setInterval(loadLanguage, 60_000);
    window.addEventListener("focus", loadLanguage);
    window.addEventListener("system-settings-updated", handleSettingsUpdate);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(intervalId);
      window.removeEventListener("focus", loadLanguage);
      window.removeEventListener("system-settings-updated", handleSettingsUpdate);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <PublicLanguageContext.Provider value={language}>
      {children}
    </PublicLanguageContext.Provider>
  );
}

export function usePublicTranslation() {
  const language = useContext(PublicLanguageContext);

  return {
    language,
    locale: getDashboardLocale(language),
    t: (text, values) => translatePublicText(language, text, values),
  };
}
