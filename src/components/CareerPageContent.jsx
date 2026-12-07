"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  FaArrowRight,
  FaBriefcase,
  FaCode,
  FaLightbulb,
  FaPaperPlane,
  FaSpinner,
  FaUsers,
} from "react-icons/fa";
import toast from "react-hot-toast";
import { CAREER_AREAS } from "@/lib/career";
import { usePublicTranslation } from "@/app/PublicLanguageContext";

const initialForm = {
  fullName: "",
  email: "",
  phone: "",
  jobPostId: "",
  areaOfInterest: "",
  portfolioUrl: "",
  linkedinUrl: "",
  message: "",
};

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
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition duration-200 placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";

const values = [
  {
    title: "Meaningful work",
    description:
      "Help shape software, web, mobile, and cloud solutions that solve real business challenges.",
    icon: FaLightbulb,
  },
  {
    title: "A team that builds",
    description:
      "Work alongside people who value thoughtful collaboration, clear communication, and quality.",
    icon: FaUsers,
  },
  {
    title: "Room to grow",
    description:
      "Bring your strengths, keep learning, and contribute ideas from the first conversation.",
    icon: FaCode,
  },
];

export default function CareerPageContent() {
  const { t } = usePublicTranslation();
  const [form, setForm] = useState(initialForm);
  const [resumeFile, setResumeFile] = useState(null);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [jobPosts, setJobPosts] = useState([]);
  const [isLoadingJobs, setIsLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState("");
  const resumeInputRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const controller = new AbortController();

    async function loadJobPosts() {
      try {
        const response = await fetch("/api/career/jobs", {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !Array.isArray(result.data)) {
          throw new Error(result.error || "Unable to load current openings.");
        }
        setJobPosts(result.data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Current job openings request failed:", error);
          setJobsError(error.message || "Unable to load current openings.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingJobs(false);
      }
    }

    loadJobPosts();
    return () => controller.abort();
  }, []);

  const revealProps = (delay = 0) => ({
    initial: shouldReduceMotion ? false : { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-60px" },
    transition: shouldReduceMotion
      ? { duration: 0 }
      : { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] },
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const chooseJob = (job) => {
    setForm((current) => ({ ...current, jobPostId: job._id }));
    document
      .getElementById("application")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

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
      toast.error(t("Choose a PDF, DOC, or DOCX file no larger than {size}.", {
        size: MAX_RESUME_SIZE_LABEL,
      }));
      event.target.value = "";
      setResumeFile(null);
      return;
    }

    setResumeFile(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const applicationData = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        applicationData.append(key, value);
      });
      applicationData.append("privacyConsent", String(privacyConsent));
      if (resumeFile) {
        applicationData.append("resumeFile", resumeFile);
      }

      const response = await fetch("/api/career", {
        method: "POST",
        body: applicationData,
      });
      const result = await response.json();

      if (!response.ok) {
        toast.error(t(result.error || "We could not submit your application."));
        return;
      }

      toast.success(t(result.message || "Application submitted successfully."));
      setForm(initialForm);
      setResumeFile(null);
      if (resumeInputRef.current) {
        resumeInputRef.current.value = "";
      }
      setPrivacyConsent(false);
    } catch (error) {
      console.error("Career application request failed:", error);
      toast.error(t("We could not reach the server. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 pb-20 pt-32 text-white sm:pt-36 md:pb-28">
        <div className="pointer-events-none absolute -left-32 top-12 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:px-12">
          <motion.div {...revealProps()} className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-cyan-200 backdrop-blur">
              <FaBriefcase aria-hidden="true" />
              {t("Careers at Sharma Technologies")}
            </span>
            <h1 className="mt-6 max-w-3xl text-4xl font-black leading-tight tracking-tight sm:text-5xl md:text-6xl">
              {t("Build what's next")}{" "}
              <span className="bg-gradient-to-r from-cyan-200 to-blue-300 bg-clip-text text-transparent">
                {t("with us.")}
              </span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-blue-100/85 sm:text-lg sm:leading-8">
              {t("Bring your curiosity and craft to a team building practical digital products. Tell us what you do best and where you'd like to make an impact.")}
            </p>
            <a
              href="#application"
              className="group mt-8 inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-white px-6 py-3 text-sm font-bold text-blue-950 shadow-lg shadow-blue-950/30 transition duration-300 hover:-translate-y-0.5 hover:bg-cyan-100 focus:outline-none focus:ring-4 focus:ring-cyan-200/40"
            >
              {t("Share your profile")}
              <FaArrowRight
                aria-hidden="true"
                className="transition-transform duration-300 group-hover:translate-x-1"
              />
            </a>
          </motion.div>

          <motion.div
            {...revealProps(0.1)}
            className="relative lg:col-span-5"
          >
            <div className="rounded-3xl border border-white/15 bg-white/[0.07] p-6 shadow-2xl shadow-black/10 backdrop-blur-sm sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-cyan-200">
                {t("A thoughtful place to grow")}
              </p>
              <p className="mt-4 text-2xl font-bold leading-snug text-white sm:text-3xl">
                {t("Great work starts with people who care about how it's made.")}
              </p>
              <div className="mt-7 flex items-center gap-3 border-t border-white/10 pt-5 text-sm text-blue-100">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-300/15 text-cyan-200">
                  <FaCode aria-hidden="true" />
                </span>
                {t("Engineering, design, and client-focused roles")}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section
        aria-labelledby="current-openings-heading"
        className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12"
      >
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">
              {t("Join our team")}
            </p>
            <h2
              id="current-openings-heading"
              className="mt-2 text-3xl font-black tracking-tight text-slate-950"
            >
              {t("Current job openings")}
            </h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-slate-600">
            {t("Explore active roles and apply directly, or send a general application below.")}
          </p>
        </div>

        {jobsError ? (
          <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {t(jobsError)}
          </p>
        ) : isLoadingJobs ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            {t("Loading current openings...")}
          </p>
        ) : jobPosts.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-6 text-slate-600">
            {t("There are no active openings right now. You can still submit a general application.")}
          </p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {jobPosts.map((job) => (
              <article
                key={job._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-lg sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold text-slate-950">{job.title}</h3>
                    {job.department && (
                      <p className="mt-1 text-sm font-medium text-slate-500">
                        {job.department}
                      </p>
                    )}
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                    {t(EMPLOYMENT_TYPE_LABELS[job.employmentType] || job.employmentType)}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium text-slate-600">
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">
                    {job.location}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">
                    {t(WORK_MODE_LABELS[job.workMode] || job.workMode)}
                  </span>
                  {job.experienceLevel && (
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">
                      {job.experienceLevel}
                    </span>
                  )}
                  {job.salaryRange && (
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">
                      {job.salaryRange}
                    </span>
                  )}
                </div>

                <p className="mt-4 text-sm font-medium leading-6 text-slate-700">
                  {job.summary}
                </p>
                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600">
                  {job.description}
                </p>
                {job.responsibilities && (
                  <div className="mt-4">
                    <h4 className="text-sm font-bold text-slate-800">
                      {t("Responsibilities")}
                    </h4>
                    <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">
                      {job.responsibilities}
                    </p>
                  </div>
                )}
                {job.requirements && (
                  <div className="mt-4">
                    <h4 className="text-sm font-bold text-slate-800">
                      {t("Requirements")}
                    </h4>
                    <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">
                      {job.requirements}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => chooseJob(job)}
                  className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800"
                >
                  {t("Apply for this job")}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section
        aria-label={t("What it's like to work with us")}
        className="mx-auto grid max-w-7xl gap-5 px-5 py-16 sm:px-8 md:grid-cols-3 lg:px-12 lg:py-20"
      >
        {values.map(({ title, description, icon: Icon }, index) => (
          <motion.article
            key={title}
            {...revealProps(index * 0.08)}
            whileHover={shouldReduceMotion ? undefined : { y: -4 }}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-900/[0.03] transition-[border-color,box-shadow] duration-300 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-900/[0.06] sm:p-7"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Icon aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-lg font-bold text-slate-900">{t(title)}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {t(description)}
            </p>
          </motion.article>
        ))}
      </section>

      <section
        id="application"
        className="scroll-mt-24 border-t border-slate-200/80 bg-gradient-to-b from-white to-blue-50/60 py-16 sm:py-20"
      >
        <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-5 lg:gap-16 lg:px-12">
          <motion.div {...revealProps()} className="lg:col-span-2">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">
              {t("Start a conversation")}
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
              {t("Tell us about yourself.")}
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              {t("Share your experience, interests, and the kind of work you're looking for. Our team will keep your details for application review and get in touch if there's a fit.")}
            </p>
            <p className="mt-6 rounded-xl border border-blue-100 bg-blue-50/80 p-4 text-sm leading-6 text-blue-950">
              {t("We welcome general applications across engineering, design, and client-facing work. Please include a portfolio or LinkedIn link if it helps show your experience.")}
            </p>
          </motion.div>

          <motion.div
            {...revealProps(0.08)}
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-900/[0.05] sm:p-8 lg:col-span-3"
          >
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="career-full-name"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    {t("Full name")} <span className="text-blue-700">*</span>
                  </label>
                  <input
                    id="career-full-name"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={handleChange}
                    minLength={2}
                    maxLength={100}
                    required
                    className={inputClassName}
                    placeholder={t("Your name")}
                  />
                </div>
                <div>
                  <label
                    htmlFor="career-email"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    {t("Email address")} <span className="text-blue-700">*</span>
                  </label>
                  <input
                    id="career-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange}
                    maxLength={254}
                    required
                    className={inputClassName}
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label
                    htmlFor="career-phone"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    {t("Phone")} <span className="font-normal text-slate-400">{t("(optional)")}</span>
                  </label>
                  <input
                    id="career-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={handleChange}
                    maxLength={30}
                    className={inputClassName}
                    placeholder="+977 ..."
                  />
                </div>
                <div>
                  <label
                    htmlFor="career-job-post"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    {t("Position of interest")}{" "}
                    <span className="font-normal text-slate-400">{t("(optional)")}</span>
                  </label>
                  <select
                    id="career-job-post"
                    name="jobPostId"
                    value={form.jobPostId}
                    onChange={handleChange}
                    className={inputClassName}
                  >
                    <option value="">{t("General application")}</option>
                    {jobPosts.map((job) => (
                      <option key={job._id} value={job._id}>
                        {job.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="career-interest"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    {t("Area of interest")} <span className="text-blue-700">*</span>
                  </label>
                  <select
                    id="career-interest"
                    name="areaOfInterest"
                    value={form.areaOfInterest}
                    onChange={handleChange}
                    required
                    className={inputClassName}
                  >
                    <option value="" disabled>
                      {t("Select an area")}
                    </option>
                    {CAREER_AREAS.map((area) => (
                      <option key={area} value={area}>
                        {t(area)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="career-resume"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    {t("Resume file")} <span className="text-blue-700">*</span>
                  </label>
                  <input
                    ref={resumeInputRef}
                    id="career-resume"
                    name="resumeFile"
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleResumeChange}
                    required
                    className={`${inputClassName} file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700`}
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    {t("PDF, DOC, or DOCX, up to {size}.", { size: MAX_RESUME_SIZE_LABEL })}
                    {resumeFile ? ` ${t("Selected: {name}", { name: resumeFile.name })}` : ""}
                  </p>
                </div>
                <div>
                  <label
                    htmlFor="career-portfolio"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    {t("Portfolio link")}{" "}
                    <span className="font-normal text-slate-400">{t("(optional)")}</span>
                  </label>
                  <input
                    id="career-portfolio"
                    name="portfolioUrl"
                    type="url"
                    value={form.portfolioUrl}
                    onChange={handleChange}
                    maxLength={2048}
                    className={inputClassName}
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <label
                    htmlFor="career-linkedin"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    {t("LinkedIn profile")}{" "}
                    <span className="font-normal text-slate-400">{t("(optional)")}</span>
                  </label>
                  <input
                    id="career-linkedin"
                    name="linkedinUrl"
                    type="url"
                    value={form.linkedinUrl}
                    onChange={handleChange}
                    maxLength={2048}
                    className={inputClassName}
                    placeholder="https://linkedin.com/in/..."
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="career-message"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  {t("A little about you")} <span className="text-blue-700">*</span>
                </label>
                <textarea
                  id="career-message"
                  name="message"
                  value={form.message}
                  onChange={handleChange}
                  minLength={20}
                  maxLength={2000}
                  rows={5}
                  required
                  className={`${inputClassName} resize-y`}
                  placeholder={t("What are you good at, and what would you like to work on?")}
                />
                <p className="mt-1 text-right text-xs text-slate-400">
                  {form.message.length}/2,000
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-600">
                <input
                  type="checkbox"
                  checked={privacyConsent}
                  onChange={(event) => setPrivacyConsent(event.target.checked)}
                  required
                  className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 accent-blue-700 focus:ring-blue-500"
                />
                <span>
                  {t("I agree that Sharma Technologies may store these details to review my application and contact me about opportunities.")}
                </span>
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="group inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-700 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-900/15 transition duration-300 hover:-translate-y-0.5 hover:from-blue-600 hover:to-indigo-600 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
              >
                {isSubmitting ? (
                  <>
                    <FaSpinner aria-hidden="true" className="animate-spin" />
                    {t("Sending application...")}
                  </>
                ) : (
                  <>
                    <FaPaperPlane aria-hidden="true" />
                    {t("Send application")}
                    <FaArrowRight
                      aria-hidden="true"
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </>
                )}
              </button>
            </form>
          </motion.div>
        </div>
      </section>
    </main>
  );
}
