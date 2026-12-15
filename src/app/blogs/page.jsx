"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";
import { FaArrowRight, FaCalendarAlt, FaClock, FaUser } from "react-icons/fa";
import { usePublicTranslation } from "@/app/PublicLanguageContext";
import { localizeContent } from "@/lib/localizedContent";

const PAGE_SIZE = 12;

function formatDate(value, locale, t) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return t("Date unavailable");
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function BlogsIndexPage() {
  const { t, locale, language } = usePublicTranslation();
  const [blogs, setBlogs] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadBlogs() {
      setIsLoading(true);
      setLoadError("");
      try {
        const response = await fetch(
          `/api/blogs?page=${page}&limit=${PAGE_SIZE}`,
          { cache: "no-store", signal: controller.signal }
        );
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.data)) {
          throw new Error(result.error || "Unable to load published articles.");
        }

        setBlogs(result.data);
        setPagination(result.pagination || { totalPages: 0 });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Blog index request failed:", error);
          setLoadError(error.message || "Unable to load published articles.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadBlogs();
    return () => controller.abort();
  }, [page]);

  const totalPages = pagination.totalPages || 0;
  const localizedBlogs = blogs.map((blog) =>
    localizeContent(blog, language)
  );

  return (
    <div className="public-site">
      <Navbar />
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 px-5 pb-16 pt-32 text-white sm:px-8 sm:pb-20">
          <div className="absolute inset-0 bg-[radial-gradient(#fff_1px,transparent_1px)] opacity-[0.08] [background-size:18px_18px]" />
          <div className="relative mx-auto max-w-7xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
              Sharma Technologies
            </p>
            <h1 className="mt-4 max-w-3xl text-4xl font-black tracking-tight sm:text-5xl">
              {t("Ideas, insights, and engineering stories.")}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-blue-100">
              {t("Explore our latest articles on technology, digital transformation, and the systems shaping what comes next.")}
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
          {loadError ? (
            <p role="alert" className="rounded-2xl bg-rose-50 p-5 text-sm text-rose-700">
              {t(loadError)}
            </p>
          ) : isLoading ? (
            <div className="py-20 text-center text-sm font-medium text-slate-500">
              {t("Loading published articles...")}
            </div>
          ) : blogs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-16 text-center">
              <h2 className="text-xl font-bold">{t("No articles published yet")}</h2>
              <p className="mt-2 text-sm text-slate-500">
                {t("Please check back soon for new insights.")}
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {localizedBlogs.map((blog) => (
                  <article
                    key={blog._id || blog.slug}
                    className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl"
                  >
                    <a href={`/blogs/${encodeURIComponent(blog.slug)}`}>
                      <div className="relative h-56 bg-slate-100">
                        <Image
                          src={blog.image}
                          alt={blog.title}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="object-cover transition duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-6">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-500">
                          <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">
                            {blog.category || t("Technology")}
                          </span>
                          {blog.readTime && (
                            <span className="inline-flex items-center gap-1.5">
                              <FaClock aria-hidden="true" />
                              {blog.readTime}
                            </span>
                          )}
                        </div>
                        <h2 className="mt-4 line-clamp-2 text-xl font-bold leading-snug text-slate-900 transition-colors group-hover:text-blue-700">
                          {blog.title}
                        </h2>
                        <RichTextDisplay
                          value={blog.description}
                          className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600"
                        />
                        <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
                          <span className="flex min-w-0 items-center gap-2 truncate">
                            <FaUser aria-hidden="true" className="shrink-0 text-blue-600" />
                            <span className="truncate">{blog.author}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <FaCalendarAlt aria-hidden="true" className="text-blue-600" />
                            {formatDate(blog.createdAt, locale, t)}
                          </span>
                        </div>
                        <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-700">
                          {t("Read article")}
                          <FaArrowRight
                            aria-hidden="true"
                            className="transition-transform group-hover:translate-x-1"
                          />
                        </span>
                      </div>
                    </a>
                  </article>
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label={t("Blog pages")}
                  className="mt-10 flex items-center justify-center gap-4"
                >
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={page === 1}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t("Previous")}
                  </button>
                  <span className="text-sm text-slate-500">
                    {t("Page {page} of {totalPages}", { page, totalPages })}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPage((current) => Math.min(totalPages, current + 1))
                    }
                    disabled={page >= totalPages}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t("Next")}
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
