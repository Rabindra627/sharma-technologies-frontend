"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { 
  User, 
  Shield, 
  Bell, 
  KeyRound, 
  Camera, 
  Mail, 
  Briefcase, 
  MapPin, 
  LocateFixed,
  Building,
  CheckCircle2
} from "lucide-react";
import RichTextEditor from "@/app/dashboard/RichTextEditor";
import {
  useDashboardSettings,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";

function getOpenStreetMapEmbedUrl(latitude, longitude) {
  const mapLatitude = Math.max(-85.05, Math.min(85.05, latitude));
  const delta = 0.01;
  const west = Math.max(-180, longitude - delta);
  const south = Math.max(-85.05, mapLatitude - delta);
  const east = Math.min(180, longitude + delta);
  const north = Math.min(85.05, mapLatitude + delta);
  const markerLatitude = Math.max(-85.05, Math.min(85.05, latitude));

  return `https://www.openstreetmap.org/export/embed.html?bbox=${west}%2C${south}%2C${east}%2C${north}&layer=mapnik&marker=${markerLatitude}%2C${longitude}`;
}

export default function ProfilePage() {
  const { siteName, profileBannerUrl } = useDashboardSettings();
  const { t } = useDashboardTranslation();
  const [activeTab, setActiveTab] = useState("preferences");
  const [isSaving, setIsSaving] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isSavingPreferences, setIsSavingPreferences] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = useRef(null);

  const [profileData, setProfileData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    role: "Administrator",
    organization: "",
    location: "",
    latitude: null,
    longitude: null,
    locationAccuracy: null,
    bio: "",
    avatarUrl: "",
    notifications: {
      securityAlerts: true,
      pipelineUpdates: true,
      weeklyDigest: true,
    }
  });

  useEffect(() => {
    const controller = new AbortController();

    async function loadProfile() {
      try {
        const response = await fetch("/api/auth/profile", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Unable to load profile.");
        }
        setProfileData(result.profile);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Profile load failed:", error);
          setLoadError(error.message || "Unable to load profile.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadProfile();
    return () => controller.abort();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setProfileData(prev => ({
      ...prev,
      [name]: value,
      ...(name === "location"
        ? { latitude: null, longitude: null, locationAccuracy: null }
        : {}),
    }));
  };

  const handleLocate = async () => {
    if (!navigator.geolocation) {
      setFeedback("Location services are not available in this browser.");
      return;
    }

    setIsLocating(true);
    setFeedback("");
    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 20000,
        });
      });
      const { latitude, longitude, accuracy } = position.coords;

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        !Number.isFinite(accuracy)
      ) {
        throw new Error("Your device returned invalid location coordinates.");
      }

      setProfileData((prev) => ({
        ...prev,
        location: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
        latitude,
        longitude,
        locationAccuracy: accuracy,
      }));
    } catch (error) {
      const locationErrors = {
        1: "Location permission was denied. Allow location access in your browser and try again.",
        2: "Your current location could not be determined. Check your device location settings and try again.",
        3: "Locating your device timed out. Try again.",
      };
      setFeedback(
        locationErrors[error.code] ||
          error.message ||
          "Unable to determine your current location."
      );
    } finally {
      setIsLocating(false);
    }
  };

  const handleAvatarChange = async (event) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    const input = event.currentTarget;
    const formData = new FormData();
    formData.append("avatar", file);
    setIsUploadingAvatar(true);
    setFeedback("");

    try {
      const response = await fetch("/api/auth/profile", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to upload profile picture.");
      }

      const avatarUrl = result.profile.avatarUrl;
      setProfileData(prev => ({ ...prev, avatarUrl }));
      try {
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
          localStorage.setItem(
            "user",
            JSON.stringify({ ...JSON.parse(storedUser), avatarUrl })
          );
          window.dispatchEvent(new Event("profile-updated"));
        }
      } catch (error) {
        console.error("Unable to refresh cached profile picture:", error);
      }
    } catch (error) {
      console.error("Profile picture upload failed:", error);
      setFeedback(error.message || "Unable to upload profile picture.");
    } finally {
      setIsUploadingAvatar(false);
      input.value = "";
    }
  };

  const handleToggleChange = async (setting) => {
    const previousNotifications = profileData.notifications;
    const notifications = {
      ...previousNotifications,
      [setting]: !previousNotifications[setting],
    };
    setProfileData(prev => ({
      ...prev,
      notifications,
    }));

    setIsSavingPreferences(true);
    setFeedback("");
    try {
      const response = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ notifications }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to save notification preferences.");
      }
      setProfileData(prev => ({
        ...prev,
        notifications: result.profile.notifications,
      }));
    } catch (error) {
      console.error("Notification preference update failed:", error);
      setProfileData(prev => ({ ...prev, notifications: previousNotifications }));
      setFeedback(error.message || "Unable to save notification preferences.");
    } finally {
      setIsSavingPreferences(false);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback("");
    try {
      const response = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          firstName: profileData.firstName,
          lastName: profileData.lastName,
          email: profileData.email,
          phone: profileData.phone,
          organization: profileData.organization,
          location: profileData.location,
          latitude: profileData.latitude,
          longitude: profileData.longitude,
          locationAccuracy: profileData.locationAccuracy,
          bio: profileData.bio,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to update profile.");
      }
      setProfileData(result.profile);
      setShowSuccessToast(true);
      setTimeout(() => setShowSuccessToast(false), 3000);
    } catch (error) {
      console.error("Profile update failed:", error);
      setFeedback(error.message || "Unable to update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const tabs = [
    { id: "general", label: t("General Profile"), icon: User },
    { id: "security", label: t("Security & Keys"), icon: Shield },
    { id: "preferences", label: t("Preferences"), icon: Bell },
  ];
  const hasLocationCoordinates =
    Number.isFinite(profileData.latitude) &&
    Number.isFinite(profileData.longitude);
  const mapEmbedUrl = hasLocationCoordinates
    ? getOpenStreetMapEmbedUrl(profileData.latitude, profileData.longitude)
    : "";
  const mapPageUrl = hasLocationCoordinates
    ? `https://www.openstreetmap.org/?mlat=${profileData.latitude}&mlon=${profileData.longitude}#map=16/${profileData.latitude}/${profileData.longitude}`
    : "";
  const safeBannerUrl = (() => {
    try {
      const url = new URL(profileBannerUrl);
      return url.protocol === "https:" && url.hostname === "res.cloudinary.com"
        ? url.href
        : "";
    } catch {
      return "";
    }
  })();

  return (
    <div className="min-h-full bg-slate-50/50 p-0 dark:bg-slate-950 text-slate-900 dark:text-slate-50 relative selection:bg-purple-500/10">
      
      {/* Toast Feedback Notification */}
      {showSuccessToast && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-xl animate-scaleIn font-medium text-sm">
          <CheckCircle2 size={18} />
          <span>{t("Profile records successfully synchronized!")}</span>
        </div>
      )}

      <div className="w-full space-y-3">
        
        {/* Profile Card Header Layout */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden group">
          {/* Cover Photo Backdrop */}
          <div
            className={`h-32 sm:h-44 relative overflow-hidden ${
              safeBannerUrl
                ? "bg-slate-800 bg-cover bg-center"
                : "bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600"
            }`}
            style={
              safeBannerUrl
                ? {
                    backgroundImage: `linear-gradient(90deg, rgba(15, 23, 42, .42), rgba(15, 23, 42, .08)), url("${safeBannerUrl}")`,
                    backgroundSize: "cover",
                    backgroundPosition: "center center",
                    backgroundRepeat: "no-repeat",
                  }
                : undefined
            }
          >
            {!safeBannerUrl && (
              <>
                <div className="absolute inset-0 bg-black/10 mix-blend-overlay" />
                <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-2xl" />
              </>
            )}
            <div className="absolute left-5 top-4 flex items-center gap-3 rounded-2xl border border-white/25 bg-slate-950/20 px-3 py-2 text-white shadow-lg backdrop-blur-md">
              <Image
                src="/images/sharma-tech.png"
                alt=""
                width={40}
                height={40}
                priority
                className="h-10 w-10 rounded-xl bg-white object-contain p-1"
              />
              <div>
                <p className="text-sm font-bold leading-tight">{siteName || "Sharma Technologies"}</p>
                <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-white/80">
                  {t("Company profile")}
                </p>
              </div>
            </div>
          </div>

          {/* User Core Bio Data Bar */}
          <div className="px-6 pb-6 relative flex flex-col sm:flex-row items-center sm:items-end gap-4 -mt-14 sm:-mt-16 text-center sm:text-left">
            <div className="relative group/avatar">
              <img
                src={profileData.avatarUrl || "/images/profile/default-user.png"}
                alt={t("Profile Avatar")}
                className="h-24 w-24 rounded-full bg-white object-cover shadow-lg ring-4 ring-white transition-transform duration-300 group-hover/avatar:scale-[1.02] dark:ring-slate-900 sm:h-28 sm:w-28"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={isLoading || isUploadingAvatar}
                aria-label={t("Change profile picture")}
                title={t("Change profile picture")}
                className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full bg-purple-600 text-white shadow-lg ring-4 ring-white transition-all hover:scale-105 hover:bg-purple-700 disabled:cursor-wait disabled:opacity-70 dark:ring-slate-900"
              >
                {isUploadingAvatar ? (
                  <span className="block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                ) : (
                  <Camera size={14} />
                )}
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                className="hidden"
                aria-label={t("Choose a profile picture")}
              />
            </div>

            <div className="flex-1 space-y-1 sm:mb-2">
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                  {profileData.firstName} {profileData.lastName}
                </h2>
                <span className="inline-flex items-center self-center sm:self-auto px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400 border border-purple-200/40">
                  {t(profileData.role)}
                </span>
              </div>
              
              <div className="flex flex-wrap justify-center sm:justify-start items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <span className="flex items-center gap-1"><Building size={13} /> {profileData.organization}</span>
                <span className="flex items-center gap-1"><MapPin size={13} /> {profileData.location}</span>
              </div>
            </div>
          </div>
        </div>

        {/* --- SYSTEM TABS BAR LAYOUT --- */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar whitespace-nowrap gap-2">
          {tabs.map((tab) => {
            const IconComponent = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold transition-all relative border-b-2 -mb-px outline-none ${
                  activeTab === tab.id
                    ? "border-purple-600 text-purple-600 dark:border-purple-400 dark:text-purple-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <IconComponent size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* --- MAIN INTERACTIVE WORKSPACE --- */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6 transition-all duration-300">
          {isLoading && (
            <p className="mb-5 text-sm text-slate-500" role="status">{t("Loading your profile...")}</p>
          )}
          {loadError && (
            <p className="mb-5 text-sm text-rose-600" role="alert">{loadError}</p>
          )}
          {feedback && (
            <p className="mb-5 text-sm text-rose-600" role="alert">{feedback}</p>
          )}

          {/* TAB CONTENT: GENERAL PROFILE */}
          {activeTab === "general" && (
            <form onSubmit={handleFormSubmit} className="animate-fadeIn">
              <fieldset disabled={isLoading || isSaving} className="space-y-6">
              <div>
                <h3 className="text-base font-bold">{t("Personal Account Profiles")}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t("Modify system identity metadata data channels across directories.")}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1.5">{t("First Name")}</label>
                  <input
                    type="text"
                    name="firstName"
                    value={profileData.firstName}
                    onChange={handleInputChange}
                    maxLength={80}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-100 dark:focus:ring-purple-950/20 dark:border-slate-800"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1.5">{t("Last Name")}</label>
                  <input
                    type="text"
                    name="lastName"
                    value={profileData.lastName}
                    onChange={handleInputChange}
                    maxLength={120}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-100 dark:focus:ring-purple-950/20 dark:border-slate-800"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1.5">{t("Email Address")}</label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      name="email"
                      value={profileData.email}
                      onChange={handleInputChange}
                      maxLength={254}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-100 dark:focus:ring-purple-950/20 dark:border-slate-800"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1.5">{t("Contact Number")}</label>
                  <input
                    type="text"
                    name="phone"
                    value={profileData.phone}
                    onChange={handleInputChange}
                    maxLength={30}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-purple-500 focus:ring-4 focus:ring-purple-100 dark:focus:ring-purple-950/20 dark:border-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1.5">{t("Corporate Placement")}</label>
                  <div className="relative">
                    <Briefcase size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      name="organization"
                      value={profileData.organization}
                      onChange={handleInputChange}
                      maxLength={160}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-transparent text-sm focus:outline-none focus:border-purple-500 dark:border-slate-800"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">{t("Geographic Location")}</label>
                  <div className="relative">
                    <input
                      type="text"
                      name="location"
                      value={profileData.location}
                      onChange={handleInputChange}
                      maxLength={120}
                      placeholder={t("Enter a location or use current location")}
                      className="w-full rounded-xl border border-slate-200 bg-transparent py-2.5 pl-3.5 pr-12 text-sm focus:border-purple-500 focus:outline-none dark:border-slate-800"
                    />
                    <button
                      type="button"
                      onClick={handleLocate}
                      disabled={isLoading || isLocating}
                      aria-label={isLocating ? "Locating current device" : "Use current location"}
                      title={isLocating ? "Locating..." : "Use current location"}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-purple-50 text-purple-600 transition-colors hover:bg-purple-100 disabled:cursor-wait disabled:opacity-60 dark:bg-purple-500/10 dark:text-purple-400 dark:hover:bg-purple-500/20"
                    >
                      {isLocating ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-purple-300 border-t-purple-600" />
                      ) : (
                        <LocateFixed size={16} />
                      )}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {t("Your browser will request location permission. The map uses OpenStreetMap; coordinates save when you synchronize your profile.")}
                  </p>
                </div>
              </div>

              {hasLocationCoordinates && (
                <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/40">
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      <p className="font-semibold">{t("Current device coordinates")}</p>
                      <p className="mt-1 font-mono">
                        {t("Latitude")} {profileData.latitude.toFixed(6)},{" "}
                        {t("Longitude")} {profileData.longitude.toFixed(6)}
                      </p>
                      {Number.isFinite(profileData.locationAccuracy) && (
                        <p className="mt-1 text-slate-500 dark:text-slate-400">
                          {t("Device accuracy")}: ±{Math.round(profileData.locationAccuracy)} m
                        </p>
                      )}
                    </div>
                    <a
                      href={mapPageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-purple-600 hover:underline dark:text-purple-400"
                    >
                      {t("Open larger map")}
                    </a>
                  </div>
                  <iframe
                    title={t("Map showing your current location")}
                    src={mapEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-64 w-full border-0"
                  />
                  <p className="px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                    {t("Map © OpenStreetMap contributors. Coordinates are saved to your profile when you synchronize it.")}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1.5">{t("Professional Bio Statement")}</label>
                <RichTextEditor
                  id="profile-bio"
                  value={profileData.bio}
                  ariaLabel={t("Professional Bio Statement")}
                  maxLength={500}
                  t={t}
                  onChange={(bio) =>
                    setProfileData((current) => ({ ...current, bio }))
                  }
                />
              </div>

              {/* Action Operations Tray */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  className="px-4 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-800 dark:hover:bg-slate-800 transition-colors"
                >
                  {t("Reset Defaults")}
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isLoading}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-md active:scale-95 disabled:opacity-50 transition-all min-w-[130px]"
                >
                  {isSaving ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <span>{t("Synchronize Profile")}</span>
                  )}
                </button>
              </div>
              </fieldset>
            </form>
          )}

          {/* TAB CONTENT: SECURITY ARCHITECTURE */}
          {activeTab === "security" && (
            <div className="space-y-6 animate-fadeIn">
              <div>
                <h3 className="text-base font-bold">{t("Access Security Matrices")}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t("Manage password architectures, MFA authentication protocols, and dynamic keys.")}</p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="font-semibold block">{t("Change Account Password")}</span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">{t("Update system credential hashes regularly for protection.")}</span>
                  </div>
                  <button className="inline-flex items-center gap-1.5 self-start sm:self-auto px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 shadow-sm transition-all">
                    <KeyRound size={14} />
                    <span>{t("Trigger Reset")}</span>
                  </button>
                </div>

                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="font-semibold block">{t("Two-Factor Authentication (MFA)")}</span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">{t("Enforce mobile token handshake challenges on every session deployment.")}</span>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xxs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/50 dark:bg-emerald-500/10 dark:text-emerald-400 tracking-wider uppercase self-start sm:self-auto">
                    {t("Active Sec-Tier")}
                  </span>
                </div>

                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="font-semibold block">{t("Hardware Security Token Keys")}</span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">{t("Register cryptographic FIDO2 USB devices or alternative keys.")}</span>
                  </div>
                  <button className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline self-start sm:self-auto">
                    {t("Configure Keys")} &rarr;
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: PREFERENCES PANEL */}
          {activeTab === "preferences" && (
            <div className="space-y-6 animate-fadeIn">
              <div>
                <h3 className="text-base font-bold">{t("Notification Protocols")}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t("Configure delivery channels for event-driven system logs.")}</p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 bg-slate-50/50 dark:bg-slate-950/20 rounded-xl border border-slate-100 dark:border-slate-800/60">
                  <div>
                    <span className="text-sm font-semibold block">{t("Critical Security Vulnerability Advisories")}</span>
                    <span className="text-xs text-slate-400">{t("Receive real-time alerts upon anomalous session intrusions.")}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleChange("securityAlerts")}
                    disabled={isSavingPreferences || isLoading}
                    aria-label={t("Toggle critical security vulnerability advisories")}
                    aria-pressed={profileData.notifications.securityAlerts}
                    className={`w-11 h-6 rounded-full transition-colors relative outline-none shrink-0 ${profileData.notifications.securityAlerts ? "bg-purple-600" : "bg-slate-200 dark:bg-slate-800"}`}
                  >
                    <span className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-md transition-transform duration-200 shadow-sm ${profileData.notifications.securityAlerts ? "translate-x-5" : ""}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between p-3.5 bg-slate-50/50 dark:bg-slate-950/20 rounded-xl border border-slate-100 dark:border-slate-800/60">
                  <div>
                    <span className="text-sm font-semibold block">{t("Continuous Deployment Pipeline Outputs")}</span>
                    <span className="text-xs text-slate-400">{t("Notify upon successful container orchestration and node instances.")}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleChange("pipelineUpdates")}
                    disabled={isSavingPreferences || isLoading}
                    aria-label={t("Toggle continuous deployment pipeline outputs")}
                    aria-pressed={profileData.notifications.pipelineUpdates}
                    className={`w-11 h-6 rounded-full transition-colors relative outline-none shrink-0 ${profileData.notifications.pipelineUpdates ? "bg-purple-600" : "bg-slate-200 dark:bg-slate-800"}`}
                  >
                    <span className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-md transition-transform duration-200 shadow-sm ${profileData.notifications.pipelineUpdates ? "translate-x-5" : ""}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between p-3.5 bg-slate-50/50 dark:bg-slate-950/20 rounded-xl border border-slate-100 dark:border-slate-800/60">
                  <div>
                    <span className="text-sm font-semibold block">{t("Weekly Operations Digest")}</span>
                    <span className="text-xs text-slate-400">{t("Receive aggregated system throughput analytics reports.")}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleChange("weeklyDigest")}
                    disabled={isSavingPreferences || isLoading}
                    aria-label={t("Toggle weekly operations digest")}
                    aria-pressed={profileData.notifications.weeklyDigest}
                    className={`w-11 h-6 rounded-full transition-colors relative outline-none shrink-0 ${profileData.notifications.weeklyDigest ? "bg-purple-600" : "bg-slate-200 dark:bg-slate-800"}`}
                  >
                    <span className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-md transition-transform duration-200 shadow-sm ${profileData.notifications.weeklyDigest ? "translate-x-5" : ""}`} />
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}