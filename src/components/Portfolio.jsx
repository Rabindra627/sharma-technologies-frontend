"use client";

import { motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FaArrowRight } from "react-icons/fa";
import { usePublicTranslation } from "@/app/PublicLanguageContext";

const projects = [
  {
    title: "E-School System",
    category: "Education Tech",
    image: "/images/e-school.png",
    tag: "Web & Mobile",
  },
  {
    title: "Logistics Management",
    category: "Supply Chain",
    image: "/images/logistics.png",
    tag: "Cloud Platform",
  },
  {
    title: "IoT Smart Building",
    category: "Smart Automation",
    image: "/images/IoT-smart.png",
    tag: "IoT & AI",
  },
  {
    title: "Smart Traffic System",
    category: "Civic Infrastructure",
    image: "/images/smart-traffic.png",
    tag: "AI Analytics",
  },
  {
    title: "Healthcare App",
    category: "Health & Care",
    image: "/images/health-care.png",
    tag: "Mobile App",
  },
];

const cardVariants = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function Portfolio() {
  const { t } = usePublicTranslation();
  const carouselRef = useRef(null);
  const [isPaused, setIsPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const carousel = carouselRef.current;
    if (!carousel || isPaused || prefersReducedMotion) return;

    let animationFrameId;
    const scroll = () => {
      carousel.scrollLeft += 0.35;

      if (carousel.scrollLeft >= carousel.scrollWidth / 2) {
        carousel.scrollLeft = 0;
      }

      animationFrameId = requestAnimationFrame(scroll);
    };

    animationFrameId = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isPaused, prefersReducedMotion]);

  const scrollCarousel = (direction) => {
    carouselRef.current?.scrollBy({
      left: direction * 380,
      behavior: "smooth",
    });
  };

  return (
    <section
      id="portfolio"
      aria-labelledby="portfolio-heading"
      className="relative isolate overflow-hidden bg-gradient-to-b from-slate-50 via-white to-blue-50/60 py-20 text-slate-900 sm:py-24 md:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-32 -z-10 h-96 w-96 rounded-full bg-blue-200/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 bottom-0 -z-10 h-[28rem] w-[28rem] rounded-full bg-indigo-200/35 blur-3xl"
      />

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <header className="mx-auto mb-12 max-w-3xl text-center sm:mb-16">
          <motion.span
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/80 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700 shadow-sm shadow-blue-950/5 backdrop-blur"
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-blue-500"
            />
            {t("Featured Works")}
          </motion.span>

          <motion.h2
            id="portfolio-heading"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.55, delay: 0.05 }}
            className="mt-5 bg-gradient-to-r from-blue-700 via-blue-500 to-indigo-500 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent sm:text-5xl"
          >
            {t("Our Portfolio")}
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.55, delay: 0.12 }}
            className="landing-section-subtitle mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8"
          >
            {t("Explore our latest enterprise solutions, intelligent AI models, and modern user platforms.")}
          </motion.p>
        </header>

        <div
          className="group/portfolio relative"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setIsPaused(false);
            }
          }}
          onTouchStart={() => setIsPaused(true)}
        >
          <div
            ref={carouselRef}
            role="region"
            aria-label={t("Featured projects")}
            tabIndex={0}
            className="no-scrollbar flex gap-5 overflow-x-auto overscroll-x-contain px-1 pb-5 pt-3 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-4 sm:gap-6 sm:pb-7"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            {[...projects, ...projects].map((project, index) => (
              <motion.article
                key={`${project.title}-${index}`}
                variants={cardVariants}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: (index % projects.length) * 0.08 }}
                whileHover={
                  prefersReducedMotion
                    ? undefined
                    : {
                        y: -8,
                        transition: {
                          type: "spring",
                          stiffness: 280,
                          damping: 22,
                        },
                      }
                }
                aria-hidden={index >= projects.length}
                className="group/card relative flex w-[82vw] min-w-[280px] max-w-[360px] shrink-0 flex-col overflow-hidden rounded-[1.65rem] border border-white/80 bg-white shadow-[0_18px_50px_-24px_rgba(15,35,75,0.28)] transition-shadow duration-300 hover:shadow-[0_28px_65px_-25px_rgba(37,99,235,0.32)] sm:w-[360px]"
              >
                <div className="relative h-56 overflow-hidden bg-slate-100 sm:h-60">
                  <Image
                    src={project.image}
                    alt={project.title}
                    fill
                    sizes="(max-width: 640px) 82vw, 360px"
                    className="object-cover transition-transform duration-700 ease-out group-hover/card:scale-110"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-slate-950/5 opacity-70 transition-opacity duration-300 group-hover/card:opacity-100"
                  />
                  <span className="absolute left-4 top-4 inline-flex items-center rounded-full border border-white/60 bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur-md">
                    {t(project.tag)}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute bottom-4 right-4 grid h-10 w-10 translate-y-2 place-items-center rounded-full bg-white/90 text-blue-700 opacity-0 shadow-lg backdrop-blur transition-all duration-300 group-hover/card:translate-y-0 group-hover/card:opacity-100"
                  >
                    <FaArrowRight size={14} />
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6 sm:p-7">
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-600">
                    {t(project.category)}
                  </span>
                  <h3 className="mt-2 text-xl font-bold tracking-tight text-slate-900 transition-colors duration-300 group-hover/card:text-blue-700">
                    {project.title}
                  </h3>

                  <a
                    href="#contact"
                    tabIndex={index >= projects.length ? -1 : undefined}
                    aria-label={t("Discuss a project like {title}", { title: project.title })}
                    className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-semibold text-slate-600 transition-colors duration-300 hover:text-blue-700"
                  >
                    <span>{t("Discuss a similar project")}</span>
                    <span
                      aria-hidden="true"
                      className="grid h-9 w-9 place-items-center rounded-full bg-slate-50 text-slate-600 transition-all duration-300 group-hover/card:bg-blue-600 group-hover/card:text-white"
                    >
                      <FaArrowRight size={13} />
                    </span>
                  </a>
                </div>
              </motion.article>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-5">
            <p className="text-xs font-medium text-slate-500 sm:text-sm">
              {t("Discover what we can build together")}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollCarousel(-1)}
                aria-label={t("Scroll to previous projects")}
                className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <FaArrowRight className="rotate-180" size={13} />
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel(1)}
                aria-label={t("Scroll to next projects")}
                className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <FaArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
