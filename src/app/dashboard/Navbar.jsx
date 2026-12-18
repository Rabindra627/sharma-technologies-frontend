"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from 'next/image';
import Link from "next/link";
import toast from 'react-hot-toast';
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  Menu,
  Bell,
  ChevronDown,
  FileText,
  FolderKanban,
  Mail,
  UserPlus,
  Users,
} from "lucide-react";
import {
  useDashboardAccess,
  useDashboardSettings,
  useDashboardTranslation,
} from "@/app/dashboard/DashboardSettingsContext";
import LanguageSelector from "@/components/LanguageSelector";

const notificationIcons = {
  blog: FileText,
  client: Briefcase,
  inquiry: Mail,
  project: FolderKanban,
  user: UserPlus,
};

const DASHBOARD_PAGE_TITLES = {
  "/dashboard": "Dashboard",
  "/dashboard/manage-users": "Manage Users",
  "/dashboard/manage-users/roles": "Roles & Permissions",
  "/dashboard/companies": "Companies",
  "/dashboard/departments": "Departments",
  "/dashboard/employees": "Employees",
  "/dashboard/clients": "Clients",
  "/dashboard/projects": "Projects",
  "/dashboard/inquiries": "Inquiries",
  "/dashboard/inquiries/assistant": "Inquiry Assistant",
  "/dashboard/finance": "Finance",
  "/dashboard/payroll-attendance": "Payroll & Attendance",
  "/dashboard/careers": "Careers",
  "/dashboard/careers/jobs": "Job Posts",
  "/dashboard/blogs": "Blogs",
  "/dashboard/blogs/comments": "Blog Comments",
  "/dashboard/profile": "Profile",
  "/dashboard/settings": "Settings",
};

function formatNotificationTime(value, timeZone, locale) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";

  return date.toLocaleString(locale, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });
}

export default function Navbar({
  setCollapsed,
  collapsed,
  setMobileOpen,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const notificationsRef = useRef(null);
  const notificationTabRefs = useRef({});
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState("");
  const [notificationTab, setNotificationTab] = useState("all");
  const [updatingNotificationId, setUpdatingNotificationId] = useState(null);

  const router = useRouter();
  const pathname = usePathname();
  const dashboardSettings = useDashboardSettings();
  const access = useDashboardAccess();
  const { language, locale, t } = useDashboardTranslation();
  const normalizedPathname =
    pathname?.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const pageTitle =
    DASHBOARD_PAGE_TITLES[normalizedPathname] ||
    (access.moduleNavigation || [])
      .flatMap((module) => module.items || [])
      .find((item) => item.href === normalizedPathname)?.label ||
    "Dashboard";
  const unreadNotificationCount = notifications.filter(
    (notification) => notification.status === "unread"
  ).length;
  const inProgressNotificationCount = notifications.filter(
    (notification) => notification.status === "in_progress"
  ).length;
  const visibleNotifications =
    notificationTab === "unread"
      ? notifications.filter((notification) => notification.status === "unread")
      : notificationTab === "in_progress"
        ? notifications.filter(
            (notification) => notification.status === "in_progress"
          )
        : notifications;
  const notificationTabs = [
    { value: "all", label: t("All"), count: notifications.length },
    { value: "unread", label: t("Unread"), count: unreadNotificationCount },
    {
      value: "in_progress",
      label: t("In Progress"),
      count: inProgressNotificationCount,
    },
  ];
  // Mock Active User Data matching your interface layout
  const currentUser = {
    name: "Rabindra Sharma",
    role: "Administrator",
    email: "rabindra@enterprise.io",
    avatarUrl: "https://i.pravatar.cc/150?img=12"
  };

  // Inside your Navbar component:
  const [user, setUser] = useState(null);
 
  const changeLanguage = async (event) => {
    const nextLanguage = event.target.value;
    if (!access.isAdmin || nextLanguage === language) return;

    try {
      const response = await fetch("/api/auth/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ language: nextLanguage }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to update dashboard language.");
      }

      window.dispatchEvent(
        new CustomEvent("system-settings-updated", { detail: result.settings })
      );
      toast.success(t("Dashboard language updated for everyone."));
    } catch (error) {
      console.error("Dashboard language update failed:", error);
      toast.error(error.message || t("Unable to update dashboard language."));
    }
  };


useEffect(() => {
  const storedUser = localStorage.getItem("user");
  if (storedUser) {
    // Queue the state update safely after the initial paint cycle completes
    setTimeout(() => {
      setUser(JSON.parse(storedUser));
    }, 0);
  }
}, []);

async function updateNotificationStatus(stateId, status) {
  const notification = notifications.find((item) => item.stateId === stateId);
  if (
    !notification ||
    notification.status === status ||
    updatingNotificationId
  ) {
    return;
  }

  const previousStatus = notification.status;
  setUpdatingNotificationId(stateId);
  setNotifications((current) =>
    current.map((item) =>
      item.stateId === stateId ? { ...item, status } : item
    )
  );

  try {
    const response = await fetch("/api/auth/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ stateId, status }),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Unable to update notification status.");
    }
    if (result.notification?.status !== status) {
      throw new Error("The notification status response was invalid.");
    }
  } catch (error) {
    console.error("Dashboard notification status update failed:", error);
    setNotifications((current) =>
      current.map((item) =>
        item.stateId === stateId
          ? { ...item, status: previousStatus }
          : item
      )
    );
    toast.error(error.message || t("Unable to update notification status."));
  } finally {
    setUpdatingNotificationId(null);
  }
}

function handleNotificationTabKeyDown(event, currentIndex) {
  let nextIndex;
  if (event.key === "ArrowRight") {
    nextIndex = (currentIndex + 1) % notificationTabs.length;
  } else if (event.key === "ArrowLeft") {
    nextIndex =
      (currentIndex - 1 + notificationTabs.length) %
      notificationTabs.length;
  } else if (event.key === "Home") {
    nextIndex = 0;
  } else if (event.key === "End") {
    nextIndex = notificationTabs.length - 1;
  } else {
    return;
  }

  event.preventDefault();
  const nextTab = notificationTabs[nextIndex].value;
  setNotificationTab(nextTab);
  notificationTabRefs.current[nextTab]?.focus();
}

  useEffect(() => {
    function syncProfilePicture() {
      const storedUser = localStorage.getItem("user");
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch (error) {
          console.error("Unable to refresh cached dashboard user:", error);
        }
      }
    }

    window.addEventListener("profile-updated", syncProfilePicture);
    return () => window.removeEventListener("profile-updated", syncProfilePicture);
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadNotifications() {
      try {
        const response = await fetch("/api/auth/notifications", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = await response.json();

        if (response.status === 401 || response.status === 403) {
          if (active) {
            setNotifications([]);
            setNotificationsError(
              "Administrator access is required to view notifications."
            );
          }
          return;
        }
        if (!response.ok) {
          throw new Error(result.error || "Unable to load recent notifications.");
        }
        if (!Array.isArray(result.notifications)) {
          throw new Error("The notifications response was invalid.");
        }

        if (active) {
          setNotifications(result.notifications);
          setNotificationsError("");
        }
      } catch (error) {
        if (error.name !== "AbortError" && active) {
          console.error("Dashboard notifications request failed:", error);
          setNotifications([]);
          setNotificationsError(error.message || "Unable to load recent notifications.");
        }
      } finally {
        if (active) {
          setNotificationsLoading(false);
        }
      }
    }

    loadNotifications();
    const intervalId = window.setInterval(loadNotifications, 60_000);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, []);
 
  // Close the popup menu gracefully if clicked outside the container
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false);
      }
      if (
        notificationsRef.current &&
        !notificationsRef.current.contains(event.target)
      ) {
        setIsNotificationsOpen(false);
      }
    }
    
    if (isOpen || isNotificationsOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, isNotificationsOpen]);

  // Logout functionality
  const onLogout = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        localStorage.removeItem("user");
        sessionStorage.clear();
        toast.success(t("Logged Out Successfully!"));
        setTimeout(() => {
          router.push("/");
          router.refresh();
        }, 500);
      }
    } catch (error) {
      toast.error(t("Error logging out"));
      console.error(error);
    }
  };

  return (
    <header className="sticky top-0 z-40">
      <div className="h-15 bg-white/90 backdrop-blur-xl border-b border-slate-200 px-6 flex items-center justify-between shadow-sm dark:bg-slate-900/90 dark:border-slate-800">
        
        {/* Left Side Controls */}
        <div className="flex items-center gap-4">
          
          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileOpen(true)}
            className="
              lg:hidden
              p-2 rounded-xl
              hover:bg-slate-100
              dark:hover:bg-slate-800
              transition-all
            "
          >
            <Menu size={22} className="text-slate-700 dark:text-slate-200" />
          </button>

          {/* Desktop Collapse Trigger */}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="
              hidden lg:flex
              p-2 rounded-xl
              hover:bg-slate-100
              dark:hover:bg-slate-800
              transition-all
            "
          >
            <Menu size={20} className="text-slate-700 dark:text-slate-200" />
          </button>

          <div className="min-w-0">
            <p className="truncate text-lg font-bold text-slate-800 dark:text-slate-100">
              {t(pageTitle)}
            </p>
          </div>
        </div>

        {/* Center Search Bar */}
        {/* <div className="hidden md:flex flex-1 max-w-xl mx-10">
          <div className="relative w-full">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="text"
              placeholder="Search anything..."
              className="
                w-full
                pl-12 pr-4 py-3
                rounded-2xl
                bg-slate-50
                dark:bg-slate-950
                border border-transparent
                focus:border-purple-500
                focus:ring-4
                focus:ring-purple-100
                dark:focus:ring-purple-950/30
                outline-none
                transition-all
                text-slate-800
                dark:text-slate-100
              "
            />
          </div>
        </div> */}

        {/* Right Side Utility Actions */}
        <div className="flex items-center gap-4">
          
          <LanguageSelector
            value={language}
            onChange={changeLanguage}
            ariaLabel={t("Dashboard language")}
            disabled={!access.isAdmin}
            options={[
              { value: "en", country: "us", label: t("English") },
              { value: "ne", country: "np", label: t("Nepali") },
              { value: "hi", country: "in", label: t("Hindi") },
            ]}
            className="rounded-xl border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            visualClassName="px-2.5 py-2 text-sm"
          />

          {/* Notifications Utility */}
          <div className="relative" ref={notificationsRef}>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsNotificationsOpen((open) => !open);
              }}
              aria-label={`${t("Notifications")}${unreadNotificationCount ? `, ${unreadNotificationCount.toLocaleString(locale)} ${t("Unread").toLowerCase()}` : ""}`}
              aria-expanded={isNotificationsOpen}
              aria-haspopup="dialog"
              className="relative rounded-2xl bg-slate-100 p-3 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <Bell size={20} className="text-slate-700 dark:text-slate-200" />
              {unreadNotificationCount > 0 && (
                <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-slate-100 bg-red-500 dark:border-slate-800" />
              )}
            </button>

            {isNotificationsOpen && (
              <div
                role="dialog"
                aria-label={t("Recent notifications")}
                className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {t("Recent notifications")}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {t("Activity from the last 24 hours")}
                    </p>
                  </div>
                  {notifications.length > 0 && (
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                      {notifications.length.toLocaleString(locale)}
                    </span>
                  )}
                </div>

                <div className="max-h-[min(60vh,28rem)] overflow-y-auto p-2">
                  <div
                    role="tablist"
                    aria-label={t("Notification filters")}
                    aria-orientation="horizontal"
                    className="mb-2 flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
                  >
                    {notificationTabs.map((tab, index) => {
                      const isSelected = notificationTab === tab.value;

                      return (
                        <button
                          key={tab.value}
                          ref={(element) => {
                            notificationTabRefs.current[tab.value] = element;
                          }}
                          id={`notification-filter-${tab.value}`}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          aria-controls="notification-filter-panel"
                          tabIndex={isSelected ? 0 : -1}
                          onClick={() => setNotificationTab(tab.value)}
                          onKeyDown={(event) =>
                            handleNotificationTabKeyDown(event, index)
                          }
                          className={`flex-1 rounded-lg px-2 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                            isSelected
                              ? "bg-white text-violet-700 shadow-sm dark:bg-slate-900 dark:text-violet-300"
                              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                          }`}
                        >
                          {tab.label}
                          <span className="ml-1 opacity-70">{tab.count.toLocaleString(locale)}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    id="notification-filter-panel"
                    role="tabpanel"
                    aria-labelledby={`notification-filter-${notificationTab}`}
                    tabIndex={0}
                    className="outline-none"
                  >
                    {notificationsLoading ? (
                      <p className="px-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                        {t("Loading notifications…")}
                      </p>
                    ) : notificationsError ? (
                      <p
                        role="alert"
                        className="px-3 py-8 text-center text-sm text-rose-600 dark:text-rose-400"
                      >
                        {t(notificationsError)}
                      </p>
                    ) : visibleNotifications.length === 0 ? (
                      <p className="px-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                        {t(
                          notificationTab === "unread"
                            ? "No unread notifications."
                            : notificationTab === "in_progress"
                              ? "No notifications in progress."
                              : "No recent activity. New updates will appear here."
                        )}
                      </p>
                    ) : (
                      visibleNotifications.map((notification) => {
                        const Icon =
                          notificationIcons[notification.type] || Bell;
                        const statusLabels = {
                          unread: t("Unread"),
                          read: t("Read"),
                          in_progress: t("In Progress"),
                          completed: t("Completed"),
                          not_applicable: t("Not applicable"),
                        };

                        return (
                          <div
                            key={notification.stateId}
                            className="rounded-xl px-3 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                          >
                            <Link
                              href={notification.href}
                              onClick={() => {
                                if (notification.status === "unread") {
                                  updateNotificationStatus(
                                    notification.stateId,
                                    "read"
                                  );
                                }
                                setIsNotificationsOpen(false);
                              }}
                              className="flex min-w-0 items-start gap-3"
                            >
                              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300">
                                <Icon size={16} aria-hidden="true" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                                  {t(notification.title)}
                                </span>
                                <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">
                                  {notification.description}
                                </span>
                                <time
                                  dateTime={notification.createdAt}
                                  className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500"
                                >
                                  {formatNotificationTime(
                                    notification.createdAt,
                                    dashboardSettings.timeZone,
                                    locale
                                  )}
                                </time>
                              </span>
                            </Link>
                            <div className="mt-2 flex items-center justify-between gap-2 pl-12">
                              <span
                                className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                                  notification.status === "unread"
                                    ? "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"
                                    : notification.status === "in_progress"
                                      ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                                      : notification.status === "completed"
                                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                {statusLabels[notification.status] ||
                                  t("Unread")}
                              </span>
                              <select
                                aria-label={`${t("Update notification status")}: ${notification.title}`}
                                value={notification.status}
                                disabled={updatingNotificationId !== null}
                                onChange={(event) =>
                                  updateNotificationStatus(
                                    notification.stateId,
                                    event.target.value
                                  )
                                }
                                className="max-w-36 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/10 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                              >
                                <option value="unread">{t("Unread")}</option>
                                <option value="read">{t("Read")}</option>
                                <option value="in_progress">
                                  {t("In Progress")}
                                </option>
                                <option value="completed">
                                  {t("Completed")}
                                </option>
                                <option value="not_applicable">
                                  {t("Not applicable")}
                                </option>
                              </select>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Interactive User Profile Menu Wrapper */}
          <div className="relative inline-block text-left" ref={menuRef}>
            
            {/* Dropdown Anchor Target Button */}
            <button
              onClick={() => {
                setIsNotificationsOpen(false);
                setIsOpen(!isOpen);
              }}
              className="
                flex items-center gap-3
                bg-white
                dark:bg-slate-950
                border border-slate-200
                dark:border-slate-800
                rounded-2xl
                px-3 py-1.5
                hover:shadow-md
                transition-all
                outline-none
                active:scale-[0.98]
              "
              aria-expanded={isOpen}
              aria-haspopup="true"
            >
              <Image
                src={user?.avatarUrl || "/images/profile/default-user.png"}
                alt={`profile`}
                width={100}
                height={100}
                className="
                  w-9 h-9
                  rounded-full
                  object-cover
                  ring-2 ring-slate-200 dark:ring-slate-700
                "
              />

              <div className="hidden sm:block text-left">
                <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                  {user?.name}
                </h4>

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-none mt-0.5">
                  {t(user?.role || currentUser.role)}
                </p>
              </div>

              <ChevronDown
                size={16}
                className={`text-slate-500 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
              />
            </button>

            {/* POPUP DROPDOWN MENU PANEL */}
            {isOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto origin-top-right rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 focus:outline-none z-50 transform transition-all animate-scaleIn">
                
                {/* User Account Quick Details Card */}
                <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/20 rounded-t-2xl">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">{t("Signed In As")}</p>
                  <div className="flex min-w-0 items-center gap-3">
                    <Image
                      src={user?.avatarUrl || '/images/profile/default-user.png'}
                      alt={'profile'}
                      height={100}
                      width={100}
                      className="w-8 h-8 rounded-full object-cover ring-2 ring-slate-200 dark:ring-slate-700"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-slate-800 dark:text-slate-200 block text-sm break-words">{user?.name}</span>
                      <span className="text-xs text-slate-400 dark:text-slate-500 block break-all leading-4 font-mono">{user?.email}</span>
                    </div>
                  </div>
                </div>

                {/* Action Links & Navigation Options */}
                <div className="p-1.5 space-y-0.5">
                  <a
                    href="/dashboard/profile"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/60 transition-colors group"
                  >
                    <svg className="w-4 h-4 text-slate-400 group-hover:text-purple-500 transition-colors" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                    </svg>
                    <span>{t("Account Profile")}</span>
                  </a>

                  <a
                    href="/dashboard/settings"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/60 transition-colors group"
                  >
                    <svg className="w-4 h-4 text-slate-400 group-hover:text-purple-500 transition-colors" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.43l-1.003.767c-.31.236-.465.62-.412 1.002a5.573 5.573 0 010 .534c-.053.382.102.766.412 1.002l1.003.767c.383.293.493.814.26 1.43l-1.296 2.247a1.125 1.125 0 01-1.37.49l-1.216-.456a1.125 1.125 0 00-1.076.124a5.507 5.507 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281a1.125 1.125 0 00-.646-.87a5.555 5.555 0 01-.22-.127a1.125 1.125 0 00-1.074-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.43l1.003-.767c.31-.236.465-.62.412-1.002a5.56 5.56 0 010-.534c.053-.382-.102-.766-.412-1.002l-1.003-.767a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.49l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128c.332-.183.582-.495.644-.869l.214-1.28z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>{t("System Settings")}</span>
                  </a>
                </div>

                {/* Session Termination Button Divider */}
                <div className="p-1.5 border-t border-slate-100 dark:border-slate-800/80">
                  <button
                    // onClick={() => {
                    //   setIsOpen(false);
                    //   alert("Ending dashboard session...");
                      
                    // }}
                    onClick={onLogout}
                    className="flex w-full items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10 transition-colors group text-left"
                  >
                    <svg className="w-4 h-4 text-rose-400 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                    </svg>
                    <span>{t("Sign Out")}</span>
                  </button>
                </div>

              </div>
            )}
          </div>

        </div>
      </div>
    </header>
  );
}