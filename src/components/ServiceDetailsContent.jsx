"use client";

import Link from "next/link";
import {
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Layers,
  Smartphone,
  Terminal,
  Zap,
} from "lucide-react";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { usePublicTranslation } from "@/app/PublicLanguageContext";

const serviceIcons = {
  web: Code2,
  mobile: Smartphone,
  cloud: Cloud,
  ai: BrainCircuit,
};

export default function ServiceDetailsContent({ service }) {
  const { t } = usePublicTranslation();
  const IconComponent = serviceIcons[service.icon];

  return (
    <div className="public-site">
      <Navbar />
      <main className="min-h-screen bg-slate-50/60 text-slate-800">
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 px-4 pb-20 pt-28 text-white sm:px-6 sm:pb-24 lg:px-8 lg:pb-32">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#fff_1px,transparent_1px)] opacity-10 [background-size:16px_16px]" />
          <div className="relative z-10 mx-auto max-w-5xl">
            <Link
              href="/#services"
              className="group mb-6 inline-flex items-center gap-2 text-xs font-medium text-blue-100 outline-none transition-colors hover:text-white sm:text-sm"
            >
              <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-1" />
              {t("Back to Services")}
            </Link>
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-2xl space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-cyan-200 backdrop-blur-md">
                  {t("Our Expertise")}
                </span>
                <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                  {t(service.title)}
                </h1>
                <p className="text-base font-medium tracking-wide text-blue-100 sm:text-lg">
                  {t(service.tagline)}
                </p>
              </div>
              <div className="hidden h-20 w-20 shrink-0 items-center justify-center self-center rounded-3xl border border-white/20 bg-white/10 text-white shadow-2xl backdrop-blur-md md:flex lg:h-24 lg:w-24">
                <IconComponent size={40} className="stroke-[1.5]" />
              </div>
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 translate-y-[2px]">
            <svg viewBox="0 0 1440 60" className="h-auto min-h-[20px] w-full" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
              <path fill="#f8fafc" d="M0,32L120,42.7C240,53,480,75,720,74.7C960,75,1200,53,1320,42.7L1440,32L1440,60L1320,60C1200,60,960,60,720,60C480,60,240,60,120,60L0,60Z" />
            </svg>
          </div>
        </section>

        <section className="relative z-30 mx-auto -mt-8 max-w-5xl px-4 py-12 sm:-mt-12 sm:px-6 lg:-mt-16 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="space-y-6 sm:space-y-8 lg:col-span-8">
              <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-md sm:p-8">
                <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Compass size={18} className="text-blue-600" /> {t("Service Overview")}
                </h2>
                <p className="max-w-prose text-left text-base leading-7 text-slate-600">
                  {t(service.longDescription)}
                </p>
              </div>
              <div className="space-y-4">
                <h3 className="flex items-center gap-2 px-1 text-lg font-bold text-slate-900">
                  <Layers size={18} className="text-blue-600" /> {t("Key Capabilities")}
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {service.features.map((feature) => (
                    <div key={feature.title} className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition-all hover:border-slate-200 hover:shadow-md">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500 transition-transform group-hover:scale-110" />
                        <div>
                          <h4 className="mb-1 text-sm font-bold text-slate-800">{t(feature.title)}</h4>
                          <p className="text-xs leading-relaxed text-slate-500">{t(feature.desc)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-6 lg:sticky lg:top-24 lg:col-span-4">
              <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-md">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-400">
                  <Terminal size={16} className="text-blue-600" /> {t("Technologies")}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {service.techStack.map((technology) => (
                    <span key={technology} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600">
                      {technology}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-md">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-400">
                  <Cpu size={16} className="text-blue-600" /> {t("Execution Process")}
                </h3>
                <ol className="space-y-4">
                  {service.workflow.map((step, index) => (
                    <li key={step} className="group flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white">
                        0{index + 1}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 transition-colors group-hover:text-slate-900">
                        {t(step)}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 to-indigo-950 p-6 text-white shadow-lg">
                <div className="pointer-events-none absolute -bottom-6 -right-6 opacity-10 transition-transform duration-500 group-hover:scale-110">
                  <Zap size={120} />
                </div>
                <h3 className="relative z-10 mb-1.5 text-base font-bold">{t("Have a Project in Mind?")}</h3>
                <p className="relative z-10 mb-4 text-xs leading-relaxed text-slate-300">
                  {t("Let’s collaborate to build reliable, high-performance solutions custom-tailored to handle your enterprise objectives.")}
                </p>
                <Link
                  href="/#contact"
                  className="relative z-10 inline-flex w-full items-center justify-center rounded-xl bg-blue-600 py-2.5 text-center text-xs font-semibold text-white shadow-md outline-none transition-all hover:bg-blue-500 active:scale-[0.98]"
                >
                  {t("Initiate Consult")}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
