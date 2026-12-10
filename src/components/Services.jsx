"use client";

import { FaCode, FaMobileAlt, FaCloud, FaRobot, FaCheck, FaGift, FaClock, FaMapMarkerAlt } from "react-icons/fa";
import { motion } from "framer-motion";
import Link from "next/link";
import { usePublicTranslation } from "@/app/PublicLanguageContext";

const services = [
  {
    slug: "web-development",
    title: "Web Development",
    icon: <FaCode size={24} />,
    originalPrice: 50000,
    offerPrice: 29999,
    billingCycle: "one-time",
    duration: "2-3 weeks",
    badge: "Most Popular",
    exclusiveOffer: "Free 1-year hosting and domain",
    features: [
      "Custom 5-Page Modern Design",
      "CMS & SEO Optimization Built-in",
      "2-3 Week Delivery",
      "12 Months Maintenance Support",
    ],
    ctaText: "Get Started",
    theme: {
      badge: "bg-blue-50 text-blue-600 border-blue-200",
      iconBg: "bg-blue-500/10 text-blue-600",
      button: "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20",
      highlight: "border-blue-100 bg-blue-50/40",
    },
  },
  {
    slug: "mobile-apps",
    title: "Mobile Apps",
    icon: <FaMobileAlt size={24} />,
    originalPrice: 150000,
    offerPrice: 90999,
    billingCycle: "starting at",
    duration: "6-8 weeks",
    badge: "Best Value MVP",
    exclusiveOffer: "Free app launch-readiness review",
    features: [
      "Single Codebase (React Native / Flutter)",
      "Core UI/UX & Backend Integration",
      "Scalable Cloud Database Setup",
      "App Store & Play Store Publishing",
    ],
    ctaText: "Build MVP",
    theme: {
      badge: "bg-emerald-50 text-emerald-600 border-emerald-200",
      iconBg: "bg-emerald-500/10 text-emerald-600",
      button: "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20",
      highlight: "border-emerald-100 bg-emerald-50/40",
    },
  },
  {
    slug: "cloud-solutions",
    title: "Cloud Solutions",
    icon: <FaCloud size={24} />,
    originalPrice: 25000,
    offerPrice: 3999,
    billingCycle: "/month",
    duration: "1 week",
    badge: "Cost Saver",
    exclusiveOffer: "NPR 500 service credit on signup",
    features: [
      "Auto-scaling Cloud Architecture",
      "Daily Backups & Disaster Recovery",
      "Database Optimization & Tuning",
      "24/7 Monitoring & 99.9% Uptime SLA",
    ],
    ctaText: "Scale Infrastructure",
    theme: {
      badge: "bg-sky-50 text-sky-600 border-sky-200",
      iconBg: "bg-sky-500/10 text-sky-600",
      button: "bg-sky-600 hover:bg-sky-700 text-white shadow-sky-500/20",
      highlight: "border-sky-100 bg-sky-50/40",
    },
  },
  {
    slug: "ai-systems",
    title: "AI Systems",
    icon: <FaRobot size={24} />,
    originalPrice: 25000,
    offerPrice: 12499,
    billingCycle: "starting at",
    duration: "4-6 weeks",
    badge: "Exclusive Launch",
    exclusiveOffer: "Free AI use-case and prompt review",
    features: [
      "Custom RAG / LLM Integration",
      "Natural Language Processing Workflows",
      "Enterprise Data Privacy & Security",
      "3 Months Dedicated AI Support",
    ],
    ctaText: "Deploy AI",
    theme: {
      badge: "bg-indigo-50 text-indigo-600 border-indigo-200",
      iconBg: "bg-indigo-500/10 text-indigo-600",
      button: "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20",
      highlight: "border-indigo-100 bg-indigo-50/40",
    },
  },
];

function formatNpr(amount, locale) {
  return `NPR ${new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(amount)}`;
}

const container = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.12,
    },
  },
};

const item = {
  hidden: { opacity: 0, y: 40 },
  show: { opacity: 1, y: 0 },
};

export default function Services() {
  const { t, locale } = usePublicTranslation();

  return (
    <motion.section
      id="services"
      aria-labelledby="services-heading"
      initial="hidden"
      whileInView="show"
      viewport={{ once: true }}
      variants={container}
      className="relative overflow-hidden bg-gradient-to-b from-slate-50 via-white to-blue-50/40 py-20 text-slate-900 sm:py-24"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-100/50 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-5 sm:px-6">
        <header className="mx-auto mb-12 max-w-3xl text-center sm:mb-14">
          <span className="inline-flex items-center gap-2 rounded-full border border-rose-100 bg-rose-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-rose-700">
            <FaMapMarkerAlt aria-hidden="true" />
            {t("Nepal launch offers")}
          </span>
          <h2 id="services-heading" className="mt-5 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            {t("Build more. Spend smarter.")}
          </h2>
          <p className="landing-section-subtitle mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            {t("Special pricing for businesses and startups in Nepal, with a useful launch bonus included in every package.")}
          </p>
          <p className="mt-4 text-xs font-semibold tracking-wide text-slate-500">
            {t("All prices are in Nepalese Rupees (NPR).")}
          </p>
        </header>

        <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:gap-6 xl:grid-cols-4">
          {services.map((service) => (
            <motion.article
              key={service.slug}
              variants={item}
              transition={{ duration: 0.5 }}
              whileHover={{ y: -6 }}
              className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-lg shadow-slate-200/50 transition-all duration-300 hover:border-slate-300 hover:shadow-2xl sm:p-7"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 via-emerald-400 to-rose-500 opacity-80" />
              <div>
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div className={`rounded-2xl p-3 ${service.theme.iconBg}`} aria-hidden="true">
                    {service.icon}
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-[11px] font-bold ${service.theme.badge}`}>
                    {t(service.badge)}
                  </span>
                </div>

                <h3 className="text-xl font-bold tracking-tight text-slate-900">{t(service.title)}</h3>

                <div className="my-5 border-b border-slate-100 pb-5">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-2xl font-extrabold tracking-tight text-slate-950">
                      {formatNpr(service.offerPrice, locale)}
                    </span>
                    <span className="text-xs font-medium text-slate-500">{t(service.billingCycle)}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-xs text-slate-400 line-through">
                      {t("Standard")} {formatNpr(service.originalPrice, locale)}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      {t("Save")} {Math.round((1 - service.offerPrice / service.originalPrice) * 100)}%
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <FaClock aria-hidden="true" className="shrink-0 text-slate-400" />
                    <span>{t("Estimated delivery: {duration}", { duration: t(service.duration) })}</span>
                  </div>
                </div>

                <div className={`mb-6 flex items-start gap-3 rounded-2xl border p-4 ${service.theme.highlight}`}>
                  <FaGift aria-hidden="true" className="mt-0.5 shrink-0 text-rose-600" size={15} />
                  <div>
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-800">
                      {t("Nepal special offer")}
                    </span>
                    <span className="text-xs leading-5 text-slate-600">{t(service.exclusiveOffer)}</span>
                  </div>
                </div>

                <ul className="mb-8 space-y-3.5">
                  {service.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-xs font-medium leading-5 text-slate-600">
                      <span className="mt-0.5 rounded-full bg-emerald-100 p-0.5 text-emerald-600">
                        <FaCheck aria-hidden="true" size={10} />
                      </span>
                      <span>{t(feature)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={`/services/${service.slug}`}
                className={`mt-auto inline-flex w-full items-center justify-center rounded-xl px-4 py-3.5 text-xs font-bold tracking-wide shadow-md transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${service.theme.button}`}
              >
                {t(service.ctaText)}
              </Link>
            </motion.article>
          ))}
        </div>
        <p className="mt-7 text-center text-xs text-slate-500">
          {t("Final scope and delivery schedule are confirmed with you before work begins.")}
        </p>
      </div>
    </motion.section>
  );
}