"use client";

import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BlogEngagement from "@/components/BlogEngagement";
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";
import { FaUser, FaCalendarAlt, FaClock, FaArrowLeft } from "react-icons/fa";
import { useState, useEffect, use } from "react";
import { usePublicTranslation } from "@/app/PublicLanguageContext";
import { localizeContent } from "@/lib/localizedContent";

export default function BlogDetails({ params }) {
  const { t, locale, language } = usePublicTranslation();
  const [blog, setBlog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loginRequired, setLoginRequired] = useState(false);

  const resolvedParams = use(params);
  const slug = resolvedParams?.slug;

  useEffect(() => {
    let activeController = null;

    async function fetchBlog() {
      if (activeController) activeController.abort();
      const controller = new AbortController();
      activeController = controller;
      setLoading(true);
      setLoadError("");
      setLoginRequired(false);

      try {
        const response = await fetch(`/api/blogs/${encodeURIComponent(slug)}`, {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = await response.json();

        if (response.status === 401) {
          setLoginRequired(true);
          window.dispatchEvent(new Event("sharma:request-login"));
          return;
        }

        if (response.status === 403) {
          throw new Error(
            "Please use an active user account to read blog articles."
          );
        }

        if (!response.ok || !result.success || !result.data) {
          throw new Error(result.error || "This article could not be found.");
        }

        setBlog(result.data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Blog detail request failed:", error);
          setLoadError(error.message || "Unable to load this article.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    function handleLoginComplete(event) {
      if (event.detail?.role === "USER") void fetchBlog();
    }

    window.addEventListener("sharma:login-complete", handleLoginComplete);
    if (slug) fetchBlog();

    return () => {
      window.removeEventListener("sharma:login-complete", handleLoginComplete);
      if (activeController) activeController.abort();
    };
  }, [slug]);

  const localizedBlog = localizeContent(blog, language);

  if (loading) {
    return (
      <div className="public-site">
        <Navbar />
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
          <p className="text-slate-600 dark:text-slate-400 font-medium">{t("Loading article details...")}</p>
        </div>
        <Footer />
      </div>
    );
  }

  if (loginRequired) {
    return (
      <div className="public-site">
        <Navbar />
        <main className="flex min-h-[60vh] flex-col items-center justify-center bg-slate-50 px-5 text-center dark:bg-slate-900">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t("Login required")}
          </h1>
          <p className="mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-300">
            {t("Please log in to read this article.")}
          </p>
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new Event("sharma:request-login"))
            }
            className="mt-6 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
          >
            {t("Login to read this article")}
          </button>
          <Link
            href="/blogs"
            className="mt-4 text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            {t("Browse all articles")}
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  if (loadError || !blog || !slug) {
    return (
      <div className="public-site">
        <Navbar />
        <main className="flex min-h-[60vh] flex-col items-center justify-center bg-slate-50 px-5 text-center dark:bg-slate-900">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t("Article unavailable")}
          </h1>
          <p role="alert" className="mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-300">
            {t(loadError || "This article could not be found.")}
          </p>
          <Link
            href="/blogs"
            className="mt-6 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
          >
            {t("Browse all articles")}
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  // Safe Date Formatting Function for API timestamps (e.g., ISO strings or createdAt fields)
  const formatBlogDate = (dateValue) => {
    if (!dateValue) return t("Date unavailable");
    try {
      const parsedDate = new Date(dateValue);
      if (isNaN(parsedDate.getTime())) {
        return dateValue;
      }
      return new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(parsedDate);
    } catch {
      return dateValue;
    }
  };
  
  return (
    <div className="public-site">
      <Navbar />
      
      <main className="min-h-screen bg-slate-50 text-slate-800 dark:bg-slate-900">
        {/* Modern Smoother Dynamic Hero Banner */}
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-indigo-800 to-slate-950 px-4 pt-32 pb-24 text-white sm:px-6 lg:px-8 lg:pb-32">
          {/* Subtle Grid Pattern Overlay */}
          <div className="absolute inset-0 bg-[radial-gradient(#fff_1px,transparent_1px)] opacity-10 [background-size:16px_16px] pointer-events-none" />

          {/* TOP TO MIDDLE SMOOTH BLEND */}
          <div className="absolute top-0 inset-x-0 h-1/2 bg-gradient-to-b from-black/60 to-transparent pointer-events-none z-10" />

          {/* MIDDLE TO BOTTOM SMOOTH DEEP BLEND */}
          <div className="absolute bottom-0 inset-x-0 h-1/2 bg-gradient-to-t from-black/40 to-transparent pointer-events-none z-10" />
         
          {/* Hero Content Metadata Area */}
          <div className="relative max-w-4xl mx-auto flex flex-col items-start justify-start text-start z-20 px-4">
            <Link
              href="/#blog"
              className="inline-flex py-6 gap-2 text-sm font-semibold text-slate-300 hover:text-cyan-400 transition group"
            >
              <FaArrowLeft className="transform group-hover:-translate-x-1 transition duration-200" />
              {t("Back to Blogs")}
            </Link>
            
            <span className="bg-cyan-500 text-white px-4 py-1.5 rounded-full text-xs md:text-sm font-bold tracking-wider uppercase shadow-md mb-6">
              {localizedBlog.category}
            </span>

            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-white leading-tight tracking-tight drop-shadow-md">
              {localizedBlog.title}
            </h1>

            <RichTextDisplay
              value={localizedBlog.description}
              className="mt-4 max-w-2xl text-base font-medium text-slate-200 opacity-100 drop-shadow-sm sm:text-lg md:text-xl [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
            />

            <div className="flex flex-wrap gap-4 mt-8 text-xs md:text-sm text-slate-200 font-medium">
              <span className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10 shadow-sm">
                <FaUser className="text-cyan-400" />
                {localizedBlog.author}
              </span>

              <span className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10 shadow-sm">
                <FaCalendarAlt className="text-cyan-400" />
                {/* Safe live formatting of database field */}
                {formatBlogDate(blog.createdAt)}
              </span>

              {localizedBlog.readTime && (
                <span className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10 shadow-sm">
                  <FaClock className="text-cyan-400" />
                  {localizedBlog.readTime}
                </span>
              )}
            </div>
          </div>

          {/* Seamless Wave Divider Base */}
          <div className="absolute bottom-0 left-0 right-0 w-full pointer-events-none translate-y-[2px] z-20">
            <svg
              viewBox="0 0 1440 60"
              className="w-full h-auto min-h-[20px]"
              preserveAspectRatio="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                fill="#f8fafc"
                d="M0,32L120,42.7C240,53,480,75,720,74.7C960,75,1200,53,1320,42.7L1440,32L1440,60L1320,60C1200,60,960,60,720,60C480,60,240,60,120,60L0,60Z"
              />
            </svg>
          </div>
        </section>

        {/* Content Layout Area */}
        <section className="max-w-7xl mx-auto px-4 md:px-6 py-12">
          <div className="grid lg:grid-cols-3 gap-10">
            
            <article className="lg:col-span-2">
              <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 md:p-10 shadow-xl border border-slate-100 dark:border-slate-700/50">
                <h2 className="text-2xl font-black mb-6 dark:text-white border-b border-slate-100 dark:border-slate-700 pb-4">
                  {t("Article Overview")}
                </h2>

                <RichTextDisplay
                  value={localizedBlog.content}
                  className="public-prose space-y-6 whitespace-pre-line text-base font-normal leading-relaxed text-slate-700 dark:text-slate-300 md:text-lg [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-4 [&_ul]:list-disc [&_ul]:pl-5"
                />
              </div>
              <BlogEngagement blogId={blog._id} />
            </article>

            {/* Sidebar Elements */}
            <aside className="space-y-6">
              <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 shadow-lg text-center border border-slate-100 dark:border-slate-700/50">
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center text-3xl font-black mx-auto shadow-md">
                  {localizedBlog.author?.charAt(0)}
                </div>

                <h3 className="mt-4 text-xl font-bold dark:text-white">
                  {localizedBlog.author}
                </h3>

                <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                  {t("Technology Contributor")}
                </p>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 shadow-lg border border-slate-100 dark:border-slate-700/50">
                <h3 className="font-bold text-lg mb-4 dark:text-white">
                  {t("Technologies")}
                </h3>

                <div className="flex flex-wrap gap-2.5">
                  {["Next.js", "React", "IoT", "AI", "Cloud", "Node.js"].map(
                    (tag) => (
                      <span
                        key={tag}
                        className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-sm text-slate-700 dark:text-slate-200 font-medium"
                      >
                        {tag}
                      </span>
                    ),
                  )}
                </div>
              </div>

              <div className="bg-gradient-to-br from-cyan-600 to-blue-600 rounded-3xl p-8 text-white shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full translate-x-10 -translate-y-10 pointer-events-none" />

                <h3 className="text-xl font-bold">{t("Stay Updated")}</h3>

                <p className="mt-3 text-sm text-cyan-50/90 leading-relaxed">
                  {t("Subscribe to receive the latest technology articles and insights.")}
                </p>

                <button className="mt-6 w-full sm:w-fit bg-white text-cyan-700 px-6 py-3 rounded-xl font-semibold shadow-md hover:bg-cyan-50 transition active:scale-95">
                  {t("Subscribe")}
                </button>
              </div>
            </aside>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}