"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { FaTimes, FaEnvelope, FaLock, FaPhone, FaUser } from "react-icons/fa";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { usePublicTranslation } from "@/app/PublicLanguageContext";
import LanguageSelector from "@/components/LanguageSelector";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [mfaChallenge, setMfaChallenge] = useState(false);
  const [publicRegistration, setPublicRegistration] = useState(true);
  const [user, setUser] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const continueAfterLoginRef = useRef(false);
  const requestedDashboardPathRef = useRef("");
  const handledDashboardRedirectRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const router = useRouter();
  const { language, setVisitorLanguage, t } = usePublicTranslation();
  const publicTranslatorRef = useRef(t);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    mfaCode: "",
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    publicTranslatorRef.current = t;
  }, [t]);

  useEffect(() => {
    if (handledDashboardRedirectRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth") === "required") {
      handledDashboardRedirectRef.current = true;
      const returnTo = params.get("returnTo");
      if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
        const target = new URL(returnTo, window.location.origin);
        if (
          target.origin === window.location.origin &&
          target.pathname.startsWith("/dashboard/")
        ) {
          requestedDashboardPathRef.current =
            `${target.pathname}${target.search}${target.hash}`;
        }
      }

      continueAfterLoginRef.current = false;
      // The server redirect carries the login intent into this client-only modal.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setModalOpen(true);
    } else if (params.get("accessDenied") === "1") {
      handledDashboardRedirectRef.current = true;
      toast.error(publicTranslatorRef.current(
        "You are signed in, but your account does not have access to this dashboard module."
      ));
      router.replace("/", { scroll: false });
    }
  }, [router]);

  const handleLanguageChange = (event) => {
    setVisitorLanguage(event.target.value);
  };

  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));

    setErrors((prev) => ({
      ...prev,
      [e.target.name]: "",
    }));
  };

  const validate = () => {
    let newErrors = {};

    if (mfaChallenge) {
      if (!/^\d{6}$/.test(form.mfaCode)) {
        newErrors.mfaCode = t("Enter the 6-digit code from your authenticator app");
      }
      return newErrors;
    }

    if (!isLogin && (form.name.trim().length < 2 || form.name.trim().length > 100)) {
      newErrors.name = t("Enter a name between 2 and 100 characters");
    }

    if (!form.email.trim()) {
      newErrors.email = t("Email is required");
    } else if (
      form.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    ) {
      newErrors.email = t("Invalid email address");
    }

    if (!form.password.trim()) {
      newErrors.password = t("Password is required");
    } else if (form.password.length < (isLogin ? 6 : 8)) {
      newErrors.password = t("Password must be at least {count} characters", {
        count: isLogin ? 6 : 8,
      });
    } else if (
      !isLogin &&
      new TextEncoder().encode(form.password).length > 72
    ) {
      newErrors.password = t("Password must not exceed 72 bytes");
    }

    if (!isLogin) {
      const phoneDigits = form.phone.replace(/\D/g, "");
      if (form.phone.length > 30 || phoneDigits.length < 7 || !/^[0-9+().\s-]*$/.test(form.phone)) {
        newErrors.phone = t("Enter a valid phone number");
      }

      if (!form.confirmPassword) {
        newErrors.confirmPassword = t("Please confirm your password");
      } else if (form.password !== form.confirmPassword) {
        newErrors.confirmPassword = t("Passwords do not match");
      }
    }

    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const endpoint = mfaChallenge
        ? "/api/auth/mfa/verify"
        : isLogin
          ? "/api/auth/login"
          : "/api/auth/register";
      const payload = mfaChallenge
        ? { code: form.mfaCode }
        : isLogin
        ? { email: form.email, password: form.password }
        : {
            name: form.name,
            email: form.email,
            phone: form.phone,
            password: form.password,
            confirmPassword: form.confirmPassword,
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok) {
        if (data.requiresMfa) {
          setMfaChallenge(true);
          setForm((prev) => ({ ...prev, mfaCode: "" }));
          setErrors({});
          return;
        }

        setMfaChallenge(false);
        setForm({
          name: "",
          email: "",
          phone: "",
          password: "",
          confirmPassword: "",
          mfaCode: "",
        });
        setErrors({});
        setModalOpen(false);
        setMobileMenuOpen(false);

        if (isLogin) {
          toast.success(t(data.message || "Logged in successfully"));
          if (data.user?.token) {
            localStorage.setItem("user", JSON.stringify(data.user));
          }
          setUser(data.user);
          let dashboardUser = null;
          try {
            const accessResponse = await fetch("/api/auth/me", {
              cache: "no-store",
              credentials: "include",
            });
            const accessResult = await accessResponse.json();
            if (!accessResponse.ok || !accessResult.user) {
              throw new Error(
                accessResult.error || "Unable to load dashboard permissions."
              );
            }
            dashboardUser = accessResult.user;
          } catch (accessError) {
            console.error("Post-login access lookup failed:", accessError);
            toast.error(
              t("Signed in, but dashboard access could not be loaded. Please refresh.")
            );
            return;
          }

          const shouldContinueRequestedAction =
            continueAfterLoginRef.current && dashboardUser.role === "USER";
          continueAfterLoginRef.current = false;
          const requestedDashboardPath = requestedDashboardPathRef.current;
          requestedDashboardPathRef.current = "";

          if (shouldContinueRequestedAction) {
            window.dispatchEvent(
              new CustomEvent("sharma:login-complete", {
                detail: { role: dashboardUser.role },
              })
            );
            router.refresh();
          } else if (requestedDashboardPath) {
            const requestedPathname = new URL(
              requestedDashboardPath,
              window.location.origin
            ).pathname;
            const canAccessRequestedPath =
              dashboardUser.isAdmin ||
              dashboardUser.moduleNavigation?.some((module) =>
              module.items?.some((item) => {
                const modulePath = item.href?.replace(/\/$/, "");
                if (!modulePath) return false;
                  return (
                    requestedPathname === modulePath ||
                    (modulePath !== "/dashboard" &&
                      requestedPathname.startsWith(`${modulePath}/`))
                  );
                })
              );

            if (canAccessRequestedPath) {
              router.replace(requestedDashboardPath);
            } else {
              toast.error(
                t(
                  "You are signed in, but your account does not have access to this dashboard module."
                )
              );
              router.replace("/");
            }
          } else if (
            dashboardUser.isAdmin ||
            (dashboardUser.moduleNavigation || []).length > 0
          ) {
            router.push("/dashboard");
          } else {
            router.push("/");
          }
        } else {
          toast.success(t(data.message || "Account created successfully"));
          setIsLogin(true);
          if (requestedDashboardPathRef.current) setModalOpen(true);
        }
      } else {
        toast.error(t(data.error || "Authentication failed"));
      }
    } catch (error) {
      console.error(error);
      toast.error(t("Something went wrong"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const menuItems = [
    { name: t("Services"), href: "#services" },
    { name: t("Portfolio"), href: "#portfolio" },
    { name: t("Blog"), href: "#blog" },
    { name: t("Career"), href: "/career" },
    { name: t("Contact"), href: "#contact" },
  ];

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleScrollClick = (e, href) => {
    e.preventDefault();
    const target = document.querySelector(href);
    if (target) {
      const offsetPosition =
        target.getBoundingClientRect().top + window.pageYOffset - 70;
      window.scrollTo({
        top: offsetPosition,
        behavior: "smooth",
      });
      setMobileMenuOpen(false);
    }
  };

  const handleMenuClick = (e, href) => {
    if (href.startsWith("#")) {
      if (window.location.pathname === "/") {
        handleScrollClick(e, href);
      } else {
        e.preventDefault();
        router.push(`/${href}`);
      }
    }

    setMobileMenuOpen(false);
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      localStorage.removeItem("user");
      setUser(null);
      setDropdownOpen(false);
      router.push("/");
    } catch (err) {
      toast.error(t("Logout failed"));
    }
  };

  useEffect(() => {
    async function checkLogin() {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(data.user);
            if (data.user.role === "ADMIN") {
              router.push("/dashboard");
            }
          }
        }
      } catch (error) {
        console.error("Auth check failed:", error);
      }
    }
    checkLogin();
  }, [router]);

  useEffect(() => {
    function handleLoginRequest() {
      continueAfterLoginRef.current = true;
      requestedDashboardPathRef.current = "";
      setMobileMenuOpen(false);
      setDropdownOpen(false);
      setIsLogin(true);
      setMfaChallenge(false);
      setErrors({});
      setForm((current) => ({
        ...current,
        password: "",
        confirmPassword: "",
        mfaCode: "",
      }));
      setModalOpen(true);
    }

    window.addEventListener("sharma:request-login", handleLoginRequest);
    return () =>
      window.removeEventListener("sharma:request-login", handleLoginRequest);
  }, []);

  useEffect(() => {
    fetch("/api/auth/settings/public", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (response.ok) setPublicRegistration(result.publicRegistration);
      })
      .catch((error) => {
        console.error("Registration availability check failed:", error);
      });
  }, []);

  return (
    <>
      <nav
        className={`fixed top-0 w-full z-50 transition-all duration-500 ease-in-out ${
          scrolled
            ? "bg-white/90 backdrop-blur-md shadow-sm py-3 border-b border-slate-100"
            : "bg-transparent py-5"
        }`}
      >
        <div className="max-w-7xl mx-auto flex justify-between items-center px-4 sm:px-6 lg:px-8">
          {/* Logo Element */}
          <Link
            href="/"
            onClick={(e) => {
              if (window.location.pathname === "/") {
                handleScrollClick(e, "#home");
              }
            }}
            className="flex items-center"
          >
            <div className="relative w-12 h-12 sm:w-14 sm:h-14 transition-transform duration-300 hover:scale-105">
              <Image
                src="/images/sharma-tech.png"
                alt={t("Sharma Technologies Logo")}
                fill
                className="object-contain"
                priority
              />
            </div>
          </Link>

          {/* Desktop Navigation Links & Action Buttons */}
          <ul className="hidden md:flex items-center space-x-6 lg:space-x-8 font-medium">
            {menuItems.map((item, index) => (
              <li key={index}>
                <Link
                  href={item.href}
                  onClick={(e) => handleMenuClick(e, item.href)}
                  className={`text-sm tracking-wide transition-all duration-300 relative py-2 group ${
                    scrolled
                      ? "text-slate-700 hover:text-blue-600"
                      : "text-white/90 hover:text-white"
                  }`}
                >
                  {item.name}
                  <span
                    className={`absolute bottom-0 left-0 w-0 h-0.5 transition-all duration-300 group-hover:w-full ${
                      scrolled ? "bg-blue-600" : "bg-white"
                    }`}
                  />
                </Link>
              </li>
            ))}

            <li>
              <LanguageSelector
                value={language}
                onChange={handleLanguageChange}
                ariaLabel={t("Select site language")}
                options={[
                  { value: "default", country: "default", label: t("Use site default") },
                  { value: "en", country: "us", label: t("English") },
                  { value: "ne", country: "np", label: t("Nepali") },
                  { value: "hi", country: "in", label: t("Hindi") },
                ]}
                className={`rounded-full border ${
                  scrolled
                    ? "border-slate-200 text-slate-700"
                    : "border-white/30 text-white"
                }`}
                visualClassName="px-3 py-2 text-xs font-semibold"
              />
            </li>

            <li>
              {!user ? (
                /* Login / Signup Button (Gray-White theme when scrolled) */
                <button
                  onClick={() => {
                    continueAfterLoginRef.current = false;
                    requestedDashboardPathRef.current = "";
                    setModalOpen(true);
                    setIsLogin(true);
                  }}
                  className={`text-sm font-semibold px-5 py-2 rounded-full transition-all duration-300 border outline-none active:scale-95 ${
                    scrolled
                      ? "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 hover:text-blue-600"
                      : "bg-white/20 text-white border-white/30 backdrop-blur-sm hover:bg-white hover:text-slate-800"
                  }`}
                >
                  {t("Login / Signup")}
                </button>
              ) : (
                /* Logged-In User Button (Matching Gray-White theme when scrolled) */
                user.role === "USER" && (
                  <div className="relative" ref={dropdownRef}>
                    <button
                      onClick={() => setDropdownOpen(!dropdownOpen)}
                      className={`flex items-center space-x-2 text-sm font-medium px-4 py-2 rounded-full transition-all duration-300 outline-none active:scale-95 border ${
                        scrolled
                          ? "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 hover:text-blue-600"
                          : "bg-white/20 text-white border-white/30 backdrop-blur-sm hover:bg-white/30"
                      }`}
                    >
                      <span>{t("Welcome, {name}", { name: user.name || user.email })}</span>
                      <svg
                        className={`w-3.5 h-3.5 transform transition-transform duration-300 ${
                          dropdownOpen ? "rotate-180" : "rotate-0"
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </button>

                    <AnimatePresence>
                      {dropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.95 }}
                          transition={{ duration: 0.15, ease: "easeOut" }}
                          className="absolute right-0 mt-2 w-44 bg-white text-slate-800 rounded-2xl shadow-xl ring-1 ring-slate-900/5 py-1 z-50 overflow-hidden border border-slate-100"
                        >
                          <button
                            onClick={handleLogout}
                            className="block w-full text-left px-4 py-2.5 text-sm font-medium hover:bg-red-50 hover:text-red-600 transition-colors"
                          >
                            {t("Logout")}
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              )}
            </li>
          </ul>

          {/* Mobile Drawer Toggle */}
          <button
            aria-label={t("Toggle navigation menu")}
            className="md:hidden flex flex-col items-end justify-center w-8 h-8 space-y-1.5 z-50 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/20 p-1"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <span
              className={`block h-0.5 rounded-full transition-all duration-300 transform origin-right ${
                mobileMenuOpen
                  ? "w-6 -rotate-45 translate-x-px -translate-y-px"
                  : "w-6"
              } ${scrolled || mobileMenuOpen ? "bg-slate-800" : "bg-white"}`}
            />
            <span
              className={`block h-0.5 rounded-full transition-all duration-300 ${
                mobileMenuOpen ? "w-0 opacity-0" : "w-4"
              } ${scrolled || mobileMenuOpen ? "bg-slate-800" : "bg-white"}`}
            />
            <span
              className={`block h-0.5 rounded-full transition-all duration-300 transform origin-right ${
                mobileMenuOpen
                  ? "w-6 rotate-45 translate-x-px translate-y-px"
                  : "w-5"
              } ${scrolled || mobileMenuOpen ? "bg-slate-800" : "bg-white"}`}
            />
          </button>
        </div>
      </nav>

      {/* Mobile Drawer Panel */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 md:hidden"
            />

            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", bounce: 0, duration: 0.4 }}
              className="fixed top-0 right-0 bottom-0 w-full max-w-[280px] bg-white z-40 md:hidden pt-24 px-6 shadow-2xl flex flex-col justify-between pb-8"
            >
              <ul className="flex flex-col space-y-5 text-slate-700 font-medium text-lg">
                {menuItems.map((item, index) => (
                  <motion.li
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    key={index}
                  >
                    <Link
                      href={item.href}
                      onClick={(e) => handleMenuClick(e, item.href)}
                      className="block py-2 hover:text-blue-600 transition-colors duration-200"
                    >
                      {item.name}
                    </Link>
                  </motion.li>
                ))}
              </ul>

              <div className="pt-4 border-t border-slate-100">
                <label className="mb-4 block">
                  <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t("Site language")}
                  </span>
                  <LanguageSelector
                    value={language}
                    onChange={handleLanguageChange}
                    ariaLabel={t("Select site language")}
                    options={[
                      { value: "default", country: "default", label: t("Use site default") },
                      { value: "en", country: "us", label: t("English") },
                      { value: "ne", country: "np", label: t("Nepali") },
                      { value: "hi", country: "in", label: t("Hindi") },
                    ]}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 text-slate-700"
                    visualClassName="w-full px-3 py-2.5 text-sm font-semibold"
                  />
                </label>
                {!user ? (
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      continueAfterLoginRef.current = false;
                      requestedDashboardPathRef.current = "";
                      setModalOpen(true);
                      setIsLogin(true);
                    }}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-base text-center py-3 rounded-full font-semibold transition-all active:scale-[0.98]"
                  >
                    {t("Login / Signup")}
                  </button>
                ) : (
                  user.role === "USER" && (
                    <div className="space-y-3">
                      <div className="text-sm font-medium text-slate-600 px-1">
                        {t("Signed in as")}{" "}
                        <span className="font-semibold text-slate-900 block truncate">
                          {user.name || user.email}
                        </span>
                      </div>
                      <button
                        onClick={handleLogout}
                        className="w-full bg-slate-100 hover:bg-red-50 hover:text-red-600 border border-slate-200 text-slate-700 text-sm text-center py-2.5 rounded-full font-semibold transition"
                      >
                        {t("Logout")}
                      </button>
                    </div>
                  )
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Authentication Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-start sm:items-center justify-center z-50 px-4 py-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="bg-white w-full max-w-md max-h-[calc(100dvh-2rem)] rounded-3xl shadow-2xl overflow-y-auto relative border border-slate-100"
            >
              <button
                onClick={() => {
                  setModalOpen(false);
                  requestedDashboardPathRef.current = "";
                  if (
                    new URLSearchParams(window.location.search).get("auth") ===
                    "required"
                  ) {
                    router.replace("/", { scroll: false });
                  }
                  if (continueAfterLoginRef.current) {
                    continueAfterLoginRef.current = false;
                    window.dispatchEvent(
                      new Event("sharma:login-cancelled")
                    );
                  }
                }}
                aria-label={t("Close")}
                className="absolute top-5 right-5 z-10 text-slate-400 hover:text-slate-600 transition-colors p-1.5 hover:bg-slate-50 rounded-full"
              >
                <FaTimes size={18} />
              </button>

              <div className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white text-center py-8 px-6">
                <h2 className="text-2xl sm:text-3xl font-bold">
                  {mfaChallenge
                    ? t("Verify Sign In")
                    : isLogin
                      ? t("Welcome Back")
                      : t("Create Account")}
                </h2>
                <p className="text-sm mt-2 text-indigo-100/90">
                  {mfaChallenge
                    ? t("Enter the current code from your authenticator app")
                    : isLogin
                    ? t("Login to continue your session")
                    : t("Sign up to start building the future")}
                </p>
              </div>

              <div className="p-6 sm:p-8">
                <form onSubmit={handleSubmit} className="space-y-4">
                  {!mfaChallenge ? (
                    <>
                      {!isLogin && (
                        <div>
                          <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 transition-colors focus-within:border-blue-500">
                            <FaUser className="mr-3 flex-shrink-0 text-slate-400" size={14} />
                            <input
                              type="text"
                              name="name"
                              value={form.name}
                              onChange={handleChange}
                              placeholder={t("Full Name")}
                              autoComplete="name"
                              maxLength={100}
                              required
                              aria-invalid={Boolean(errors.name)}
                              className="w-full bg-transparent text-sm text-slate-800 outline-none"
                            />
                          </div>
                          {errors.name && <p className="ml-1 mt-1 text-xs text-red-500">{errors.name}</p>}
                        </div>
                      )}

                      <div>
                        <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 transition-colors focus-within:border-blue-500">
                          <FaEnvelope className="mr-3 flex-shrink-0 text-slate-400" size={14} />
                          <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            placeholder={t("Email Address")}
                            autoComplete="email"
                            maxLength={254}
                            required
                            aria-invalid={Boolean(errors.email)}
                            className="w-full bg-transparent text-sm text-slate-800 outline-none"
                          />
                        </div>
                        {errors.email && <p className="ml-1 mt-1 text-xs text-red-500">{errors.email}</p>}
                      </div>

                      {!isLogin && (
                        <div>
                          <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 transition-colors focus-within:border-blue-500">
                            <FaPhone className="mr-3 flex-shrink-0 text-slate-400" size={14} />
                            <input
                              type="tel"
                              name="phone"
                              value={form.phone}
                              onChange={handleChange}
                              placeholder={t("Phone Number")}
                              autoComplete="tel"
                              maxLength={30}
                              required
                              aria-invalid={Boolean(errors.phone)}
                              className="w-full bg-transparent text-sm text-slate-800 outline-none"
                            />
                          </div>
                          {errors.phone && <p className="ml-1 mt-1 text-xs text-red-500">{errors.phone}</p>}
                        </div>
                      )}

                      <div>
                        <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 transition-colors focus-within:border-blue-500">
                          <FaLock className="mr-3 flex-shrink-0 text-slate-400" size={14} />
                          <input
                            type="password"
                            name="password"
                            value={form.password}
                            onChange={handleChange}
                            placeholder={t("Password")}
                            autoComplete={isLogin ? "current-password" : "new-password"}
                            maxLength={!isLogin ? 72 : undefined}
                            required
                            aria-invalid={Boolean(errors.password)}
                            className="w-full bg-transparent text-sm text-slate-800 outline-none"
                          />
                        </div>
                        {errors.password && <p className="ml-1 mt-1 text-xs text-red-500">{errors.password}</p>}
                      </div>

                      {!isLogin && (
                        <div>
                          <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 transition-colors focus-within:border-blue-500">
                            <FaLock className="mr-3 flex-shrink-0 text-slate-400" size={14} />
                            <input
                              type="password"
                              name="confirmPassword"
                              value={form.confirmPassword}
                              onChange={handleChange}
                              placeholder={t("Confirm Password")}
                              autoComplete="new-password"
                              maxLength={72}
                              required
                              aria-invalid={Boolean(errors.confirmPassword)}
                              className="w-full bg-transparent text-sm text-slate-800 outline-none"
                            />
                          </div>
                          {errors.confirmPassword && <p className="ml-1 mt-1 text-xs text-red-500">{errors.confirmPassword}</p>}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="mt-2 w-full rounded-2xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-blue-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSubmitting
                          ? isLogin
                            ? t("Logging in...")
                            : t("Creating account...")
                          : isLogin
                            ? t("Login")
                            : t("Create Account")}
                      </button>
                    </>
                  ) : (
                    <>
                      <div>
                        <input
                          type="text"
                          name="mfaCode"
                          value={form.mfaCode}
                          onChange={handleChange}
                          placeholder={t("6-digit authenticator code")}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          required
                          aria-invalid={Boolean(errors.mfaCode)}
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-lg tracking-[0.3em] text-slate-800 outline-none focus:border-blue-500"
                        />
                        {errors.mfaCode && <p className="ml-1 mt-1 text-xs text-red-500">{errors.mfaCode}</p>}
                      </div>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full rounded-2xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSubmitting ? t("Verifying...") : t("Verify and sign in")}
                      </button>
                    </>
                  )}
                </form>

                {!mfaChallenge && <div className="text-center mt-6 text-sm text-slate-500">
                  {isLogin
                    ? t("Don't have an account?")
                    : t("Already have an account?")}
                  {isLogin && !publicRegistration ? (
                    <span className="ml-1.5 text-slate-400">{t("Registration is currently disabled.")}</span>
                  ) : (
                    <button
                      onClick={() => {
                      setIsLogin(!isLogin);
                      setErrors({});
                      setMfaChallenge(false);
                      setForm({
                        name: "",
                        email: "",
                        phone: "",
                        password: "",
                        confirmPassword: "",
                        mfaCode: "",
                      });
                      }}
                      className="ml-1.5 text-blue-600 font-semibold hover:underline outline-none"
                    >
                      {isLogin ? t("Sign Up") : t("Login")}
                    </button>
                  )}
                </div>}
                {mfaChallenge && (
                  <button
                    type="button"
                    onClick={() => {
                      setMfaChallenge(false);
                      setForm((prev) => ({ ...prev, mfaCode: "", password: "" }));
                    }}
                    className="mt-5 block w-full text-center text-sm font-semibold text-blue-600 hover:underline"
                  >
                    {t("Cancel and sign in again")}
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}