"use client";

import React, { useEffect, useRef, useState } from "react";
import { 
  Settings, 
  Globe, 
  Lock, 
  CreditCard, 
  Sliders, 
  Check, 
  Moon,
  Sun,
  Laptop,
  ImagePlus,
  Trash2
} from "lucide-react";
import {
  initialDashboardSettings,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";

export default function SettingsPage() {
  const { t, locale } = useDashboardTranslation();
  const [activeSection, setActiveSection] = useState("general");
  const [isUpdating, setIsUpdating] = useState(false);
  const [themeSetting, setThemeSetting] = useState("system");
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState(null);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [mfaSecret, setMfaSecret] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [isMfaUpdating, setIsMfaUpdating] = useState(false);
  const [bannerFile, setBannerFile] = useState(null);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState("");
  const [isBannerUpdating, setIsBannerUpdating] = useState(false);
  const bannerInputRef = useRef(null);
  const [billingData, setBillingData] = useState({
    configured: false,
    customerReady: false,
    subscription: null,
    invoices: [],
  });
  const [isBillingLoading, setIsBillingLoading] = useState(false);
  const [settingsState, setSettingsState] = useState({
    ...initialDashboardSettings,
    sessionTimeoutMinutes: String(initialDashboardSettings.sessionTimeoutMinutes),
  });

  useEffect(() => {
    return () => {
      if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl);
    };
  }, [bannerPreviewUrl]);

  useEffect(() => {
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
          throw new Error(result.error || "Unable to load system settings.");
        }
        setSettingsState({
          ...result.settings,
          sessionTimeoutMinutes: String(result.settings.sessionTimeoutMinutes),
        });
        setThemeSetting(result.settings.theme);
      } catch (error) {
        if (error.name !== "AbortError") {
          setMessage({ type: "error", text: error.message });
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadSettings();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (activeSection !== "security") return;
    let active = true;
    fetch("/api/auth/mfa", { cache: "no-store", credentials: "include" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load MFA status.");
        if (active) setMfaEnabled(result.enabled);
      })
      .catch((error) => {
        if (active) setMessage({ type: "error", text: error.message });
      });
    return () => {
      active = false;
    };
  }, [activeSection]);

  useEffect(() => {
    if (activeSection !== "billing") return;
    let active = true;
    fetch("/api/auth/settings/billing", {
      cache: "no-store",
      credentials: "include",
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load billing details.");
        if (active) setBillingData(result);
      })
      .catch((error) => {
        if (active) setMessage({ type: "error", text: error.message });
      })
      .finally(() => {
        if (active) setIsBillingLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeSection]);

  const handleToggle = (key) => {
    setSettingsState(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSelectChange = (e) => {
    const { name, value } = e.target;
    setSettingsState(prev => ({ ...prev, [name]: value }));
  };

  const handleBannerFileChange = (event) => {
    const file = event.currentTarget.files?.[0] || null;
    setBannerFile(file);
    setBannerPreviewUrl(file ? URL.createObjectURL(file) : "");
  };

  const saveCompanyBanner = async () => {
    if (!bannerFile) {
      setMessage({ type: "error", text: "Choose an image before uploading." });
      return;
    }

    setIsBannerUpdating(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append("banner", bannerFile);
      const response = await fetch("/api/auth/branding", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to upload the company banner.");
      }

      const nextSettings = {
        ...result.settings,
        sessionTimeoutMinutes: String(result.settings.sessionTimeoutMinutes),
      };
      setSettingsState(nextSettings);
      setBannerFile(null);
      setBannerPreviewUrl("");
      if (bannerInputRef.current) bannerInputRef.current.value = "";
      window.dispatchEvent(
        new CustomEvent("system-settings-updated", { detail: result.settings })
      );
      setMessage({
        type: "success",
        text: "Company banner updated for all dashboard users.",
      });
    } catch (error) {
      console.error("Company banner upload failed:", error);
      setMessage({
        type: "error",
        text: error.message || "Unable to upload the company banner.",
      });
    } finally {
      setIsBannerUpdating(false);
    }
  };

  const removeCompanyBanner = async () => {
    setIsBannerUpdating(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/branding", {
        method: "DELETE",
        credentials: "include",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to remove the company banner.");
      }

      const nextSettings = {
        ...result.settings,
        sessionTimeoutMinutes: String(result.settings.sessionTimeoutMinutes),
      };
      setSettingsState(nextSettings);
      setBannerFile(null);
      setBannerPreviewUrl("");
      if (bannerInputRef.current) bannerInputRef.current.value = "";
      window.dispatchEvent(
        new CustomEvent("system-settings-updated", { detail: result.settings })
      );
      setMessage({
        type: "success",
        text: "Company banner removed. The default branded cover is now active.",
      });
    } catch (error) {
      console.error("Company banner removal failed:", error);
      setMessage({
        type: "error",
        text: error.message || "Unable to remove the company banner.",
      });
    } finally {
      setIsBannerUpdating(false);
    }
  };

  const handleSaveChanges = async (e, section) => {
    e.preventDefault();
    setIsUpdating(true);
    setMessage(null);

    const fieldsBySection = {
      general: {
        siteName: settingsState.siteName,
        theme: themeSetting,
        publicRegistration: settingsState.publicRegistration,
      },
      localization: {
        currency: settingsState.currency,
        timeZone: settingsState.timeZone,
      },
      security: {
        sessionTimeoutMinutes: Number(settingsState.sessionTimeoutMinutes),
        twoFactorEnforced: settingsState.twoFactorEnforced,
      },
      billing: {
        billingEmail: settingsState.billingEmail,
      },
    };

    try {
      const response = await fetch("/api/auth/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(fieldsBySection[section]),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to update system settings.");
      }

      setSettingsState({
        ...result.settings,
        sessionTimeoutMinutes: String(result.settings.sessionTimeoutMinutes),
      });
      setThemeSetting(result.settings.theme);
      window.dispatchEvent(
        new CustomEvent("system-settings-updated", { detail: result.settings })
      );
      setMessage({ type: "success", text: "System settings saved." });
    } catch (error) {
      setMessage({ type: "error", text: error.message });
    } finally {
      setIsUpdating(false);
    }
  };

  const startMfaEnrollment = async () => {
    setIsMfaUpdating(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/mfa", {
        method: "POST",
        credentials: "include",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to start MFA setup.");
      setMfaSecret(result.secret);
      setMessage({ type: "success", text: "Authenticator setup started. Confirm it within 10 minutes." });
    } catch (error) {
      setMessage({ type: "error", text: error.message });
    } finally {
      setIsMfaUpdating(false);
    }
  };

  const confirmMfaEnrollment = async () => {
    setIsMfaUpdating(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/mfa", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code: mfaCode }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to verify MFA code.");
      setMfaEnabled(result.enabled);
      setMfaSecret("");
      setMfaCode("");
      setMessage({ type: "success", text: "Authenticator is now enabled for your account." });
    } catch (error) {
      setMessage({ type: "error", text: error.message });
    } finally {
      setIsMfaUpdating(false);
    }
  };

  const disableMfa = async () => {
    setIsMfaUpdating(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/mfa", {
        method: "DELETE",
        credentials: "include",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to disable MFA.");
      setMfaEnabled(false);
      setMessage({ type: "success", text: "Authenticator disabled for your account." });
    } catch (error) {
      setMessage({ type: "error", text: error.message });
    } finally {
      setIsMfaUpdating(false);
    }
  };

  const startBillingAction = async (action) => {
    setIsUpdating(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/settings/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to open Stripe billing.");
      window.location.assign(result.url);
    } catch (error) {
      setMessage({ type: "error", text: error.message });
    } finally {
      setIsUpdating(false);
    }
  };
  const navigationItems = [
    { id: "general", label: t("Preferences"), icon: Sliders },
    { id: "localization", label: t("Region & Localization"), icon: Globe },
    { id: "security", label: t("Authentication & Security"), icon: Lock },
    { id: "billing", label: t("Subscription & Billing"), icon: CreditCard },
  ];

  return (
    <div className="min-h-full bg-slate-50/50 p-0 dark:bg-slate-950 text-slate-900 dark:text-slate-50 selection:bg-purple-500/10">
      <div className="w-full space-y-3">
        {isLoading && (
          <p role="status" className="rounded-xl bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
            {t("Loading saved system settings...")}
          </p>
        )}
        {message && (
          <p
            role={message.type === "error" ? "alert" : "status"}
            className={`rounded-xl px-4 py-3 text-sm ${
              message.type === "error"
                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
            }`}
          >
            {message.text}
          </p>
        )}
        
        {/* Header Block */}
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
            <Settings className="w-5 sm:w-6 h-5 sm:h-6 text-purple-600 dark:text-purple-400" />
            <span>{t("System Configurations")}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{t("Configure layout engines, regional properties, global security filters, and billing pipelines.")}</p>
        </div>

        {/* --- SPLIT LAYOUT CONTAINER --- */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          
          {/* LEFT COLUMN: NAVIGATION ANCHORS (Sticky on Desktop) */}
          <nav className="md:col-span-4 lg:col-span-3 flex flex-row md:flex-col overflow-x-auto no-scrollbar gap-1 p-1 bg-slate-100/70 dark:bg-slate-900/50 rounded-2xl md:bg-transparent md:dark:bg-transparent md:p-0 md:sticky md:top-24">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id === "billing") setIsBillingLoading(true);
                    setActiveSection(item.id);
                  }}
                  className={`flex items-center gap-2.5 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all whitespace-nowrap outline-none text-left w-full ${
                    activeSection === item.id
                      ? "bg-white text-purple-600 shadow-sm border border-slate-200/40 dark:bg-slate-900 dark:text-purple-400 dark:border-slate-800"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <Icon size={16} className="shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* RIGHT COLUMN: INTERACTIVE FORM SHIELD */}
          <div className="md:col-span-8 lg:col-span-9 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6 transition-all">
            
            {/* SUB-SECTION: GENERAL PREFERENCES */}
            {activeSection === "general" && (
              <form onSubmit={(event) => handleSaveChanges(event, "general")} className="space-y-6 animate-fadeIn">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="text-base font-bold">{t("Preferences")}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t("Personalize dashboard visual treatments and core instance meta titles.")}</p>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">{t("Workspace Master Title")}</label>
                  <input
                    type="text"
                    name="siteName"
                    value={settingsState.siteName}
                    onChange={handleSelectChange}
                    maxLength={80}
                    disabled={isLoading}
                    className="w-full max-w-md px-3.5 py-2.5 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-100 dark:focus:ring-purple-950/20 dark:border-slate-800"
                  />
                </div>

                <section className="max-w-2xl space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                  <div>
                    <h4 className="text-sm font-bold">{t("Shared profile banner")}</h4>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {t("This company banner appears in every dashboard user’s profile header. Use a wide image with the Sharma Technologies logo.")}
                    </p>
                  </div>
                  <div
                    role="img"
                    aria-label={t("Preview of the shared company profile banner")}
                    className="flex h-28 items-center rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 bg-cover bg-center px-4"
                    style={
                      (bannerPreviewUrl || settingsState.profileBannerUrl)
                        ? {
                            backgroundImage: `linear-gradient(90deg, rgba(15, 23, 42, .42), rgba(15, 23, 42, .08)), url("${bannerPreviewUrl || settingsState.profileBannerUrl}")`,
                            backgroundSize: "cover",
                            backgroundPosition: "center center",
                            backgroundRepeat: "no-repeat",
                          }
                        : undefined
                    }
                  >
                    <span className="rounded-xl border border-white/25 bg-slate-950/25 px-3 py-2 text-sm font-bold text-white backdrop-blur-sm">
                      Sharma Technologies
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={bannerInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleBannerFileChange}
                      disabled={isLoading || isBannerUpdating}
                      className="min-w-0 flex-1 text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold dark:file:bg-slate-800"
                    />
                    <button
                      type="button"
                      onClick={saveCompanyBanner}
                      disabled={!bannerFile || isBannerUpdating || isLoading}
                      className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isBannerUpdating ? (
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      ) : (
                        <ImagePlus size={14} />
                      )}
                      {t("Upload banner")}
                    </button>
                    {settingsState.profileBannerUrl && (
                      <button
                        type="button"
                        onClick={removeCompanyBanner}
                        disabled={isBannerUpdating || isLoading}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Trash2 size={14} />
                        {t("Use default")}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t("JPG, PNG, or WebP up to 5 MB. Admin-only upload.")}
                  </p>
                </section>

                {/* Theme Mode Selector Matrix */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">{t("Interface Theme Engine")}</label>
                  <p className="max-w-xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {t("Applies across the entire dashboard and syncs to all devices.")}
                  </p>
                  <div className="grid grid-cols-3 gap-2.5 max-w-md">
                    {[
                      { id: "light", label: t("Light"), icon: Sun },
                      { id: "dark", label: t("Dark"), icon: Moon },
                      { id: "system", label: t("System"), icon: Laptop },
                    ].map((t) => {
                      const ThemeIcon = t.icon;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setThemeSetting(t.id)}
                          aria-pressed={themeSetting === t.id}
                          disabled={isLoading || isUpdating}
                          className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs font-semibold gap-1.5 transition-all ${
                            themeSetting === t.id
                              ? "border-purple-500 bg-purple-500/5 text-purple-600 dark:text-purple-400"
                              : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <ThemeIcon size={16} />
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inline Toggle Switches */}
                <div className="space-y-4 pt-2">
                  <div className="flex items-center justify-between p-3.5 bg-slate-50/50 dark:bg-slate-950/20 rounded-xl border border-slate-100 dark:border-slate-800/60 max-w-xl">
                    <div>
                      <span className="text-sm font-semibold block">{t("Public Open Registration Workspace")}</span>
                      <span className="text-xs text-slate-400">{t("Allow third-party users outside your tenant cluster to register account keys.")}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle("publicRegistration")}
                      disabled={isLoading || isUpdating}
                      aria-label={t("Toggle public user registration")}
                      aria-pressed={settingsState.publicRegistration}
                      className={`w-11 h-6 rounded-full transition-colors relative outline-none shrink-0 ${settingsState.publicRegistration ? "bg-purple-600" : "bg-slate-200 dark:bg-slate-800"}`}
                    >
                      <span className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-md transition-transform duration-200 shadow-sm ${settingsState.publicRegistration ? "translate-x-5" : ""}`} />
                    </button>
                  </div>
                </div>

                {/* Actions Bar Footer */}
                <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="submit"
                    disabled={isUpdating || isLoading}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-md active:scale-95 disabled:opacity-50 transition-all min-w-[140px]"
                  >
                    {isUpdating ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><span>{t("Commit Parameters")}</span><Check size={16} /></>}
                  </button>
                </div>
              </form>
            )}

            {/* SUB-SECTION: LOCALIZATION */}
            {activeSection === "localization" && (
              <form onSubmit={(event) => handleSaveChanges(event, "localization")} className="space-y-6 animate-fadeIn">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="text-base font-bold">{t("Region & Localization")}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t("Adjust standard telemetry timestamps and fiscal formatting properties.")}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">{t("System Base Currency")}</label>
                    <select
                      name="currency"
                      value={settingsState.currency}
                      onChange={handleSelectChange}
                      disabled={isLoading}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-purple-500 dark:border-slate-800"
                    >
                      <option value="USD">{t("USD - United States Dollar ($)")}</option>
                      <option value="EUR">{t("EUR - Euro (€)")}</option>
                      <option value="GBP">{t("GBP - British Pound (£)")}</option>
                      <option value="NPR">{t("NPR - Nepalese Rupee (Rs)")}</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">{t("Telemetry Timezone Offset")}</label>
                    <select
                      name="timeZone"
                      value={settingsState.timeZone}
                      onChange={handleSelectChange}
                      disabled={isLoading}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-purple-500 dark:border-slate-800"
                    >
                      <option value="America/New_York">{t("UTC-05:00 Eastern Time (US)")}</option>
                      <option value="Etc/UTC">{t("UTC+00:00 Coordinated Universal Time")}</option>
                      <option value="Asia/Kolkata">{t("UTC+05:30 Indian Standard Time")}</option>
                      <option value="Asia/Kathmandu">{t("UTC+05:45 Kathmandu, Nepal")}</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button type="submit" disabled={isUpdating || isLoading} className="px-5 py-2.5 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-md transition-all">
                    {t(isUpdating ? "Saving..." : "Save Localization Settings")}
                  </button>
                </div>
              </form>
            )}

            {/* SUB-SECTION: AUTHENTICATION & SECURITY */}
            {activeSection === "security" && (
              <form onSubmit={(event) => handleSaveChanges(event, "security")} className="space-y-6 animate-fadeIn">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="text-base font-bold">{t("Authentication & Security Filters")}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t("Enforce enterprise node rulesets and session fallback configurations.")}</p>
                </div>

                <div className="space-y-4 max-w-xl">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">{t("Maximum Session Inactivity TTL (Minutes)")}</label>
                    <input
                      type="number"
                      name="sessionTimeoutMinutes"
                      value={settingsState.sessionTimeoutMinutes}
                      onChange={handleSelectChange}
                      min="5"
                      max="10080"
                      required
                      disabled={isLoading}
                      className="w-full max-w-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-purple-500 dark:border-slate-800"
                    />
                  </div>

                  <div className="flex items-center justify-between p-3.5 bg-slate-50/50 dark:bg-slate-950/20 rounded-xl border border-slate-100 dark:border-slate-800/60">
                    <div>
                      <span className="text-sm font-semibold block">{t("Mandate Multi-Factor Authentication (MFA)")}</span>
                      <span className="text-xs text-slate-400">{t("Require all administrative roles to secure their profile with an MFA device handshake.")}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggle("twoFactorEnforced")}
                      disabled={isLoading || isUpdating}
                      aria-label={t("Toggle mandatory multi-factor authentication")}
                      aria-pressed={settingsState.twoFactorEnforced}
                      className={`w-11 h-6 rounded-full transition-colors relative outline-none shrink-0 ${settingsState.twoFactorEnforced ? "bg-purple-600" : "bg-slate-200 dark:bg-slate-800"}`}
                    >
                      <span className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-md transition-transform duration-200 shadow-sm ${settingsState.twoFactorEnforced ? "translate-x-5" : ""}`} />
                    </button>
                  </div>
                </div>

                <div className="max-w-xl rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold">{t("Authenticator enrollment")}</h4>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {mfaEnabled
                          ? "An authenticator app is connected to your administrator account."
                          : "Set up an authenticator before enabling mandatory MFA for all administrators."}
                      </p>
                    </div>
                    {mfaEnabled ? (
                      <button
                        type="button"
                        onClick={disableMfa}
                        disabled={isMfaUpdating || settingsState.twoFactorEnforced}
                        className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:hover:bg-slate-800"
                      >
                        {t("Disable authenticator")}
                      </button>
                    ) : !mfaSecret ? (
                      <button
                        type="button"
                        onClick={startMfaEnrollment}
                        disabled={isMfaUpdating || isLoading}
                        className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:hover:bg-slate-800"
                      >
                        {isMfaUpdating ? "Preparing..." : "Set up authenticator"}
                      </button>
                    ) : null}
                  </div>
                  {mfaSecret && (
                    <div className="mt-4 space-y-3">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t("Add this key to your authenticator app, then enter its current 6-digit code.")}
                      </p>
                      <code className="block select-all rounded-lg bg-slate-100 px-3 py-2 text-sm tracking-widest dark:bg-slate-950">
                        {mfaSecret}
                      </code>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          value={mfaCode}
                          onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                          aria-label={t("Authenticator verification code")}
                          placeholder={t("6-digit code")}
                          className="w-36 rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-sm tracking-widest dark:border-slate-800"
                        />
                        <button
                          type="button"
                          onClick={confirmMfaEnrollment}
                          disabled={isMfaUpdating || mfaCode.length !== 6}
                          className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                        >
                          {t(isMfaUpdating ? "Verifying..." : "Verify and enable")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button type="submit" disabled={isUpdating || isLoading} className="px-5 py-2.5 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-md transition-all">
                    {t(isUpdating ? "Deploying..." : "Enforce Security Architecture")}
                  </button>
                </div>
              </form>
            )}

            {/* SUB-SECTION: SUBSCRIPTION & BILLING */}
            {activeSection === "billing" && (
              <form
                id="billing-settings-form"
                onSubmit={(event) => handleSaveChanges(event, "billing")}
                className="space-y-6 animate-fadeIn"
              >
                {isBillingLoading && (
                  <p role="status" className="text-sm text-slate-500">
                    {t("Loading Stripe subscription and invoices...")}
                  </p>
                )}
                <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="text-base font-bold">{t("Subscription & Billing")}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t("Review infrastructure licensing metrics, invoices, and routing addresses.")}</p>
                </div>

                {/* Pricing Tier Card */}
                <div className="p-4 rounded-2xl border border-purple-100 bg-gradient-to-br from-purple-500/5 to-indigo-500/5 dark:border-purple-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 max-w-xl">
                  <div>
                    <span className="text-xs font-bold text-purple-600 dark:text-purple-400 tracking-wider uppercase">{t("Stripe subscription")}</span>
                    <h4 className="mt-1 font-bold">
                      {billingData.subscription?.planName || t("No active subscription")}
                    </h4>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {billingData.subscription
                        ? `${t(billingData.subscription.status.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()))} · ${billingData.subscription.renewsAt ? `${t("Renews")} ${new Date(billingData.subscription.renewsAt).toLocaleDateString(locale, { timeZone: settingsState.timeZone })}` : t("Renewal date unavailable")}`
                        : billingData.configured
                          ? t("Start a subscription through Stripe Checkout.")
                          : t("Stripe setup required before subscription management is available.")}
                    </span>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <span className="text-lg font-black block">
                      {billingData.subscription?.formattedPrice || "—"}
                    </span>
                    <span className="text-xxs font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 px-2 py-0.5 rounded-full uppercase">
                      {billingData.subscription?.interval || "Stripe billing"}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 max-w-xl">
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">{t("Invoicing Contact E-mail")}</label>
                  <input
                    type="email"
                    name="billingEmail"
                    value={settingsState.billingEmail}
                    onChange={handleSelectChange}
                    maxLength={254}
                    disabled={isLoading}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-purple-500 dark:border-slate-800"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  {billingData.customerReady ? (
                    <button
                      type="button"
                      onClick={() => startBillingAction("portal")}
                      disabled={isUpdating}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:hover:bg-slate-800"
                    >
                      {t("Manage Stripe subscription")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startBillingAction("checkout")}
                      disabled={isUpdating || !billingData.configured}
                      className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-700 disabled:opacity-50"
                    >
                      {t("Start subscription with Stripe")}
                    </button>
                  )}
                  <button
                    type="submit"
                    form="billing-settings-form"
                    disabled={isUpdating || isLoading}
                    className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {t("Save billing contact")}
                  </button>
                </div>

                {billingData.invoices?.length > 0 && (
                  <div className="max-w-xl space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      {t("Recent invoices")}
                    </h4>
                    {billingData.invoices.map((invoice) => (
                      <div
                        key={invoice.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 text-sm dark:border-slate-800"
                      >
                        <span>
                          {new Date(invoice.createdAt).toLocaleDateString(locale, { timeZone: settingsState.timeZone })}
                          <span className="ml-2 text-xs text-slate-500">{t(invoice.status)}</span>
                        </span>
                        <span className="flex items-center gap-3">
                          <strong>{invoice.amount}</strong>
                          {invoice.pdfUrl && (
                            <a
                              href={invoice.pdfUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-semibold text-purple-600 hover:underline dark:text-purple-400"
                            >
                              {t("Download")}
                            </a>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {billingData.configured && billingData.invoices?.length === 0 && (
                  <p className="text-xs text-slate-500">{t("No Stripe invoices are available for this account yet.")}</p>
                )}
                {!billingData.configured && (
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    {t("Configure STRIPE_SECRET_KEY, STRIPE_PRICE_ID, and APP_URL in the server environment to enable checkout and invoices.")}
                  </p>
                )}
              </form>
            )}

          </div>
        </div>

      </div>
    </div>
  );
}