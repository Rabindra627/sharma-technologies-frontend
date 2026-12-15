"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FaArrowLeft,
  FaBriefcase,
  FaMapMarkerAlt,
  FaPaperPlane,
  FaSpinner,
} from "react-icons/fa";
import toast from "react-hot-toast";
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";
import RichTextEditor from "@/app/dashboard/RichTextEditor";
import { usePublicTranslation } from "@/app/PublicLanguageContext";
import { getRichTextTextLength } from "@/lib/richText";
import { localizeContent } from "@/lib/localizedContent";

const MAX_RESUME_SIZE = 4 * 1024 * 1024;
const MAX_RESUME_SIZE_LABEL = "4 MB";
const EMPLOYMENT_TYPE_LABELS = {
  full_time: "Full time",
  part_time: "Part time",
  contract: "Contract",
  internship: "Internship",
  freelance: "Freelance",
  temporary: "Temporary",
};
const WORK_MODE_LABELS = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};
const inputClassName =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";

export default function CareerJobApplyPage({ jobId }) {
  const { t, language } = usePublicTranslation();
  const [job, setJob] = useState(null);
  const [candidate, setCandidate] = useState(null);
  const [phone, setPhone] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [message, setMessage] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginRequired, setLoginRequired] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const resumeInputRef = useRef(null);
  const localizedJob = localizeContent(job, language);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadApplication() {
      setIsLoading(true);
      setError("");

      try {
        const accountResponse = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });
        const accountResult = await accountResponse.json();
        if (!accountResponse.ok) {
          throw new Error(
            accountResult.error || "Unable to verify your candidate account."
          );
        }

        if (!accountResult.user) {
          if (!active) return;
          setCandidate(null);
          setLoginRequired(true);
          window.dispatchEvent(new Event("sharma:request-login"));
          return;
        }

        if (accountResult.user.role !== "USER") {
          if (!active) return;
          setCandidate(null);
          setLoginRequired(false);
          setError("Only candidate accounts can apply to posted jobs.");
          return;
        }

        const jobResponse = await fetch(
          `/api/career/jobs/${encodeURIComponent(jobId)}`,
          { cache: "no-store", signal: controller.signal }
        );
        const jobResult = await jobResponse.json();
        if (!jobResponse.ok || !jobResult.data) {
          throw new Error(jobResult.error || "This job opening could not be found.");
        }

        if (!active) return;
        setCandidate(accountResult.user);
        setPhone(accountResult.user.phone || "");
        setJob(jobResult.data);
        setLoginRequired(false);
      } catch (loadError) {
        if (loadError.name !== "AbortError" && active) {
          console.error("Job application page request failed:", loadError);
          setError(loadError.message || "Unable to load this job opening.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    function handleLoginComplete(event) {
      if (event.detail?.role !== "USER") {
        setLoginRequired(false);
        setError("Only candidate accounts can apply to posted jobs.");
        setIsLoading(false);
        return;
      }
      setLoginRequired(false);
      loadApplication();
    }

    window.addEventListener("sharma:login-complete", handleLoginComplete);
    loadApplication();

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("sharma:login-complete", handleLoginComplete);
    };
  }, [jobId]);

  const handleResumeChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (!file) {
      setResumeFile(null);
      return;
    }

    if (
      !/\.(pdf|doc|docx)$/i.test(file.name) ||
      file.size === 0 ||
      file.size > MAX_RESUME_SIZE
    ) {
      toast.error(
        t("Choose a PDF, DOC, or DOCX file no larger than {size}.", {
          size: MAX_RESUME_SIZE_LABEL,
        })
      );
      event.target.value = "";
      setResumeFile(null);
      return;
    }

    setResumeFile(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!candidate || !job || !resumeFile || !privacyConsent) return;

    setIsSubmitting(true);
    try {
      const applicationData = new FormData();
      applicationData.append("jobPostId", jobId);
      applicationData.append("phone", phone);
      applicationData.append("portfolioUrl", portfolioUrl);
      applicationData.append("linkedinUrl", linkedinUrl);
      applicationData.append("message", message);
      applicationData.append("privacyConsent", "true");
      applicationData.append("resumeFile", resumeFile);

      const response = await fetch("/api/career", {
        method: "POST",
        body: applicationData,
      });
      const result = await response.json();
      if (!response.ok) {
        toast.error(t(result.error || "We could not submit your application."));
        return;
      }

      setSubmitted(true);
      toast.success(t(result.message || "Application submitted successfully."));
    } catch (submitError) {
      console.error("Job application submission failed:", submitError);
      toast.error(t("We could not reach the server. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 pb-16 pt-28 sm:pt-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-12">
        <Link
          href="/career"
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 transition hover:text-blue-900"
        >
          <FaArrowLeft aria-hidden="true" />
          {t("Back to Careers")}
        </Link>

        {isLoading ? (
          <div className="mt-8 flex min-h-56 items-center justify-center rounded-3xl border border-slate-200 bg-white text-slate-600">
            <FaSpinner className="mr-3 animate-spin" aria-hidden="true" />
            {t("Loading job application...")}
          </div>
        ) : loginRequired ? (
          <section className="mx-auto mt-10 max-w-xl rounded-3xl border border-blue-100 bg-white p-8 text-center shadow-sm sm:p-10">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-blue-700">
              <FaBriefcase aria-hidden="true" />
            </span>
            <h1 className="mt-5 text-2xl font-black text-slate-950">
              {t("Sign in to apply")}
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {t("Please log in to apply for this job.")}
            </p>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new Event("sharma:request-login"))
              }
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
            >
              {t("Sign in")}
            </button>
          </section>
        ) : error ? (
          <section
            role="alert"
            className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm leading-6 text-rose-800"
          >
            {t(error)}
          </section>
        ) : job && candidate ? (
          <>
            <header className="mt-7 rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-800 p-6 text-white shadow-xl shadow-blue-950/10 sm:p-9">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-200">
                {t("Job application")}
              </p>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
                {localizedJob.title}
              </h1>
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm text-blue-100">
                <span className="inline-flex items-center gap-2">
                  <FaMapMarkerAlt aria-hidden="true" />
                  {localizedJob.location}
                </span>
                <span>{t(WORK_MODE_LABELS[job.workMode] || job.workMode)}</span>
                <span>
                  {t(EMPLOYMENT_TYPE_LABELS[job.employmentType] || job.employmentType)}
                </span>
                {localizedJob.experienceLevel && (
                  <span>{localizedJob.experienceLevel}</span>
                )}
              </div>
              {localizedJob.summary && (
                <RichTextDisplay
                  value={localizedJob.summary}
                  className="mt-5 max-w-3xl text-sm leading-7 text-blue-50 sm:text-base [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                />
              )}
            </header>

            {submitted ? (
              <section className="mt-8 rounded-3xl border border-emerald-200 bg-emerald-50 p-7 text-emerald-950 sm:p-9">
                <h2 className="text-2xl font-black">{t("Application submitted")}</h2>
                <p className="mt-2 text-sm leading-6">
                  {t("Your application for this role has been sent.")}
                </p>
                <Link
                  href="/career"
                  className="mt-5 inline-flex font-semibold text-emerald-800 underline underline-offset-4"
                >
                  {t("Back to Careers")}
                </Link>
              </section>
            ) : (
              <div className="mt-8 grid gap-7 lg:grid-cols-[0.9fr_1.1fr]">
                <aside className="space-y-5">
                  {localizedJob.description && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h2 className="text-lg font-bold text-slate-950">
                        {t("Job description")}
                      </h2>
                      <RichTextDisplay
                        value={localizedJob.description}
                        className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                      />
                    </section>
                  )}
                  {localizedJob.responsibilities && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h2 className="text-lg font-bold text-slate-950">
                        {t("Responsibilities")}
                      </h2>
                      <RichTextDisplay
                        value={localizedJob.responsibilities}
                        className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                      />
                    </section>
                  )}
                  {localizedJob.requirements && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h2 className="text-lg font-bold text-slate-950">
                        {t("Requirements")}
                      </h2>
                      <RichTextDisplay
                        value={localizedJob.requirements}
                        className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                      />
                    </section>
                  )}
                </aside>

                <form
                  onSubmit={handleSubmit}
                  className="space-y-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
                >
                  <div>
                    <h2 className="text-xl font-black text-slate-950">
                      {t("Your application")}
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      {t("Explain how your experience matches the job requirements.")}
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="candidate-name">
                        {t("Full name")}
                      </label>
                      <input
                        id="candidate-name"
                        value={candidate.name || ""}
                        readOnly
                        className={`${inputClassName} bg-slate-50`}
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="candidate-email">
                        {t("Email address")}
                      </label>
                      <input
                        id="candidate-email"
                        type="email"
                        value={candidate.email || ""}
                        readOnly
                        className={`${inputClassName} bg-slate-50`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="candidate-phone">
                        {t("Phone")}{" "}
                        <span className="font-normal text-slate-400">{t("(optional)")}</span>
                      </label>
                      <input
                        id="candidate-phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        maxLength={30}
                        className={inputClassName}
                        placeholder="+977 ..."
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="candidate-resume">
                      {t("Resume file")} <span className="text-blue-700">*</span>
                    </label>
                    <input
                      ref={resumeInputRef}
                      id="candidate-resume"
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={handleResumeChange}
                      required
                      className={`${inputClassName} file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700`}
                    />
                    <p className="mt-1.5 text-xs text-slate-500">
                      {t("PDF, DOC, or DOCX, up to {size}.", {
                        size: MAX_RESUME_SIZE_LABEL,
                      })}
                      {resumeFile
                        ? ` ${t("Selected: {name}", { name: resumeFile.name })}`
                        : ""}
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="candidate-portfolio">
                        {t("Portfolio link")}{" "}
                        <span className="font-normal text-slate-400">{t("(optional)")}</span>
                      </label>
                      <input
                        id="candidate-portfolio"
                        type="url"
                        value={portfolioUrl}
                        onChange={(event) => setPortfolioUrl(event.target.value)}
                        maxLength={2048}
                        className={inputClassName}
                        placeholder="https://..."
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="candidate-linkedin">
                        {t("LinkedIn profile")}{" "}
                        <span className="font-normal text-slate-400">{t("(optional)")}</span>
                      </label>
                      <input
                        id="candidate-linkedin"
                        type="url"
                        value={linkedinUrl}
                        onChange={(event) => setLinkedinUrl(event.target.value)}
                        maxLength={2048}
                        className={inputClassName}
                        placeholder="https://linkedin.com/in/..."
                      />
                    </div>
                  </div>

                  <div>
                    <label id="candidate-message-label" className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="candidate-message">
                      {t("Experience and motivation")}{" "}
                      <span className="text-blue-700">*</span>
                    </label>
                    <RichTextEditor
                      id="candidate-message"
                      value={message}
                      labelledBy="candidate-message-label"
                      required
                      maxLength={2000}
                      t={t}
                      placeholder={t("Describe how your experience meets the listed requirements.")}
                      onChange={setMessage}
                    />
                    <p className="mt-1.5 text-right text-xs text-slate-500">
                      {getRichTextTextLength(message)}/2000
                    </p>
                  </div>

                  <label className="flex items-start gap-3 text-sm leading-6 text-slate-600">
                    <input
                      type="checkbox"
                      checked={privacyConsent}
                      onChange={(event) => setPrivacyConsent(event.target.checked)}
                      required
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span>{t("I consent to Sharma Technologies storing my details and resume for recruitment review.")}</span>
                  </label>

                  <button
                    type="submit"
                    disabled={isSubmitting || !resumeFile || !privacyConsent}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <FaSpinner className="animate-spin" aria-hidden="true" />
                    ) : (
                      <FaPaperPlane aria-hidden="true" />
                    )}
                    {t("Submit application")}
                  </button>
                </form>
              </div>
            )}
          </>
        ) : null}
      </div>
    </main>
  );
}
