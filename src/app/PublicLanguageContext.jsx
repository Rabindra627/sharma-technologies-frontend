"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { getDashboardLocale } from "@/lib/dashboardTranslations";
import { translatePublicText } from "@/lib/publicTranslations";

const PublicLanguageContext = createContext(null);
const supportedLanguages = ["en", "ne", "hi"];

function getBrowserCountry() {
  const browserLocales = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];

  for (const locale of browserLocales) {
    try {
      const country = new Intl.Locale(locale).region;
      if (/^[A-Z]{2}$/.test(country || "")) return country;
    } catch {
      const country = locale.match(/(?:^|-)([A-Z]{2})(?:-|$)/i)?.[1];
      if (country) return country.toUpperCase();
    }
  }

  return "";
}

function isSupportedLanguage(language) {
  return supportedLanguages.includes(language);
}

function getSavedVisitorLanguage() {
  try {
    const language = window.localStorage.getItem("public-language");
    return isSupportedLanguage(language) ? language : "";
  } catch (error) {
    console.error("Unable to read visitor language preference:", error);
    return "";
  }
}

export function PublicLanguageProvider({ children }) {
  const [language, setLanguage] = useState("en");
  const [globalLanguage, setGlobalLanguage] = useState("en");
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState("");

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
          const visitorLanguage = getSavedVisitorLanguage();
          const nextGlobalLanguage = isSupportedLanguage(result.language)
            ? result.language
            : "en";
          setGlobalLanguage(nextGlobalLanguage);
          setLanguage(
            visitorLanguage || nextGlobalLanguage
          );
          setCountry(getBrowserCountry() || result.country || "");
          setRegion(result.region || "");
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Public language settings load failed:", error);
        }
      }
    }

    function handleSettingsUpdate(event) {
      const nextLanguage = event.detail?.language;
      if (isSupportedLanguage(nextLanguage)) {
        latestRequest += 1;
        setGlobalLanguage(nextLanguage);
        if (!getSavedVisitorLanguage()) setLanguage(nextLanguage);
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

  function setVisitorLanguage(nextLanguage) {
    if (nextLanguage === "default") {
      try {
        window.localStorage.removeItem("public-language");
      } catch (error) {
        console.error("Unable to clear visitor language preference:", error);
      }
      setLanguage(globalLanguage);
      return;
    }

    if (!isSupportedLanguage(nextLanguage)) return;

    try {
      window.localStorage.setItem("public-language", nextLanguage);
    } catch (error) {
      console.error("Unable to save visitor language preference:", error);
    }
    setLanguage(nextLanguage);
  }

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const locale = country ? `${language}-${country}` : getDashboardLocale(language);

  return (
    <PublicLanguageContext.Provider
      value={{ language, locale, country, region, setVisitorLanguage }}
    >
      {children}
    </PublicLanguageContext.Provider>
  );
}

export function usePublicTranslation() {
  const context = useContext(PublicLanguageContext);
  const { language, locale, country, region, setVisitorLanguage } = context;

  return {
    language,
    locale,
    country,
    region,
    setVisitorLanguage,
    t: (text, values) => translatePublicText(language, text, values),
  };
}
