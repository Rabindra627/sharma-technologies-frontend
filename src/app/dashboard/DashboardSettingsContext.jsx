"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  getDashboardLocale,
  translateDashboardText,
} from "@/lib/dashboardTranslations";

const DashboardSettingsContext = createContext(null);
const DashboardAccessContext = createContext(null);

export const initialDashboardSettings = {
  siteName: "Sharma Technologies",
  profileBannerUrl: "",
  language: "en",
  theme: "system",
  publicRegistration: true,
  currency: "USD",
  timeZone: "Asia/Kathmandu",
  sessionTimeoutMinutes: 60,
  twoFactorEnforced: false,
  billingEmail: "",
};

function isDarkTheme(theme) {
  return (
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

function applyDashboardSettings(settings) {
  document.documentElement.lang = ["en", "ne", "hi"].includes(settings.language)
    ? settings.language
    : "en";
  document.title = `${settings.siteName || "Sharma Technologies"} | ${translateDashboardText(
    settings.language || "en",
    "Dashboard"
  )}`;
}

export function DashboardSettingsProvider({ children }) {
  const [settings, setSettings] = useState(initialDashboardSettings);
  const [isDark, setIsDark] = useState(false);
  const [access, setAccess] = useState(null);
  const [accessLoading, setAccessLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadAccess() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Unable to load dashboard access.");
        }
        if (active) setAccess(result.user || null);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Dashboard access load failed:", error);
        }
      } finally {
        if (active) setAccessLoading(false);
      }
    }

    loadAccess();
    window.addEventListener("dashboard-access-updated", loadAccess);
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("dashboard-access-updated", loadAccess);
    };
  }, []);

  useEffect(() => {
    if (accessLoading || !access) return;

    let active = true;
    const controller = new AbortController();

    async function loadCompanyBranding() {
      try {
        const response = await fetch("/api/auth/branding", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        if (response.status === 401) {
          if (active) setAccess(null);
          return;
        }
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Unable to load company branding.");
        }
        if (active) {
          setSettings((current) => ({
            ...current,
            siteName: result.siteName || "Sharma Technologies",
            profileBannerUrl: result.profileBannerUrl || "",
            language: ["en", "ne", "hi"].includes(result.language)
              ? result.language
              : "en",
            theme: ["light", "dark", "system"].includes(result.theme)
              ? result.theme
              : "system",
            currency: ["USD", "EUR", "GBP", "NPR"].includes(result.currency)
              ? result.currency
              : "USD",
          }));
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Company branding load failed:", error);
        }
      }
    }

    loadCompanyBranding();
    const intervalId = window.setInterval(loadCompanyBranding, 60_000);
    window.addEventListener("focus", loadCompanyBranding);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(intervalId);
      window.removeEventListener("focus", loadCompanyBranding);
    };
  }, [access, accessLoading]);

  useEffect(() => {
    if (!access?.isAdmin) return;
    let active = true;
    const controller = new AbortController();

    async function loadSettings() {
      try {
        const response = await fetch("/api/auth/settings", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Unable to load dashboard settings.");
        }
        if (active) {
          setSettings({
            ...result.settings,
            language: ["en", "ne", "hi"].includes(result.settings.language)
              ? result.settings.language
              : "en",
          });
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Dashboard settings load failed:", error);
        }
      }
    }

    loadSettings();
    return () => {
      active = false;
      controller.abort();
    };
  }, [access?.isAdmin]);

  useEffect(() => {
    function handleSettingsUpdate(event) {
      if (event.detail) setSettings(event.detail);
    }

    window.addEventListener("system-settings-updated", handleSettingsUpdate);
    return () => window.removeEventListener("system-settings-updated", handleSettingsUpdate);
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const applySettings = () => {
      setIsDark(isDarkTheme(settings.theme));
      applyDashboardSettings(settings);
    };
    const handleSystemThemeChange = () => {
      if (settings.theme === "system") applySettings();
    };

    applySettings();
    mediaQuery.addEventListener("change", handleSystemThemeChange);
    return () => mediaQuery.removeEventListener("change", handleSystemThemeChange);
  }, [settings]);

  return (
    <DashboardAccessContext.Provider value={{ access, loading: accessLoading }}>
      <DashboardSettingsContext.Provider value={settings}>
        <div className={isDark ? "dashboard-theme-root dark" : "dashboard-theme-root"}>
          {children}
        </div>
      </DashboardSettingsContext.Provider>
    </DashboardAccessContext.Provider>
  );
}

export function useDashboardSettings() {
  const settings = useContext(DashboardSettingsContext);
  return settings || initialDashboardSettings;
}

export function useDashboardAccess() {
  const context = useContext(DashboardAccessContext);
  return {
    ...(context?.access || { isAdmin: false, modules: [] }),
    loading: context?.loading ?? false,
  };
}

export function useDashboardTranslation() {
  const settings = useDashboardSettings();
  const language = settings.language || "en";
  const t = useCallback(
    (text, values) => translateDashboardText(language, text, values),
    [language]
  );

  return {
    language,
    locale: getDashboardLocale(language),
    t,
  };
}
