"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { FaLinkedinIn, FaGithub, FaTwitter, FaFacebookF } from "react-icons/fa";
import { usePublicTranslation } from "@/app/PublicLanguageContext";

const teamMembers = [
  {
    name: "Rabindra Sharma",
    role: "Founder & Full Stack Developer",
    image: "/images/team/founder.png",
    
    description:
      "As the founder, Rabindra is the visionary and strategic leader of Sharma Technologies. Based out of Janakpur, Nepal, he drives digital innovation and manages the core development team.",
    linkedin: "https://www.linkedin.com/in/rabindra-sharma-3b46a7189",
    github: "https://github.com/RabindraSharma?tab=repositories",
    twitter: "#",
    facebook: "https://www.facebook.com/profile.php?id=100006317468529",
  },
  // {
  //   name: "Birendra Thakur",
  //   role: "Marketing Executive",
  //   image: "/images/team/me.png",
  //   description:
  //     "The strategic and creative engine behind product promotion. Responsible for driving multi-channel growth campaigns and establishing long-term enterprise brand value.",
  //   linkedin: "#",
  //   github: "#",
  //   twitter: "#",
  //   facebook: "#",
  // },
  {
    name: "Anand Sharma",
    role: "Frontend Developer",
    image: "/images/team/anand-2.jpeg",
    description:
      "Specializes in frontend architecture and UI/UX engineering. Focuses on transforming complex backend logic into responsive, highly interactive web applications.",
    linkedin: "#",
    github: "#",
    twitter: "#",
    facebook: "#",
  },
  {
    name: "Shiv Shankar Thakur",
    role: "Field Sales Executive",
    image: "/images/team/Shiv.jpeg",
    description:
      "Builds trusted relationships with prospective clients through face-to-face conversations, introducing practical technology solutions that support their business goals.",
    linkedin: "#",
    github: "#",
    twitter: "#",
    facebook: "#",
  },
];

// Staggered orchestration for the parent grid
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const smoothEase = [0.22, 1, 0.36, 1];

const popupVariants = {
  hidden: {
    opacity: 0,
    y: 20,
  },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.55,
      ease: smoothEase,
    },
  },
};

export default function OurTeamPage() {
  const { t } = usePublicTranslation();

  return (
    <section
      aria-labelledby="leadership-heading"
      className="relative overflow-hidden bg-gradient-to-br from-blue-50 via-white to-indigo-50/70 py-14 text-slate-900 md:py-16"
    >
      <div className="pointer-events-none absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-blue-200/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-indigo-200/25 blur-3xl" />

      <div className="mx-auto max-w-6xl px-6">
        <header className="mx-auto mb-14 max-w-5xl text-center md:mb-16">
          <motion.span
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.45, ease: smoothEase }}
            className="inline-flex rounded-full border border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-2 text-xs font-bold uppercase tracking-widest text-blue-700 shadow-sm"
          >
            {t("The Minds Behind Sharma Technologies")}
          </motion.span>

          <motion.h2
            id="leadership-heading"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.6, ease: smoothEase }}
            className="mx-auto mt-6 max-w-2xl bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 bg-clip-text text-2xl font-bold leading-tight tracking-tight text-transparent md:text-[2.0rem] md:leading-[1.02]"
          >
            {t("Meet Our Leadership & Engineering")}
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.6, delay: 0.1, ease: smoothEase }}
            className="landing-section-subtitle mt-5 text-base leading-7 text-slate-600 md:text-xl md:leading-8"
          >
            {t("A dedicated group of software engineers, system architects, and digital strategists building high-performance solutions for global enterprises.")}
          </motion.p>
        </header>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-8"
        >
          {teamMembers.map((member) => (
            <motion.article
              key={member.name}
              variants={popupVariants}
              whileHover={{
                y: -7,
                transition: { duration: 0.3, ease: smoothEase },
              }}
              className="group relative flex h-full flex-col items-center rounded-2xl border border-blue-100/80 bg-gradient-to-b from-white via-white to-blue-50/60 p-8 text-center shadow-lg shadow-blue-950/5 transition-[border-color,box-shadow] duration-300 ease-out hover:border-blue-300 hover:shadow-xl hover:shadow-blue-900/10"
            >
              <div className="flex flex-col items-center w-full">
                <div className="relative mb-6 h-32 w-32">
                  <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-sky-400 to-indigo-500 opacity-0 blur-md transition-opacity duration-500 ease-out group-hover:opacity-50" />
                  <div className="relative h-full w-full overflow-hidden rounded-full border-2 border-white bg-slate-50 shadow-md ring-4 ring-blue-50">
                    <Image
                      src={member.image}
                      alt={member.name}
                      fill
                      sizes="128px"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  </div>
                </div>

                <h3 className="text-xl font-bold text-slate-900 transition-colors group-hover:text-blue-700">
                  {member.name}
                </h3>
                <span className="mb-5 mt-2 rounded-full border border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-1.5 text-xs font-semibold text-blue-700">
                  {t(member.role)}
                </span>

                <p className="mb-8 text-sm leading-7 text-slate-600">
                  {t(member.description)}
                </p>
              </div>

              <div className="mt-auto flex w-full items-center justify-center gap-3 border-t border-blue-100/80 pt-5">
                {member.linkedin && member.linkedin !== "#" && (
                  <a
                    href={member.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("{name} on LinkedIn", { name: member.name })}
                    className="rounded-full bg-blue-50 p-3 text-blue-700 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-blue-600 hover:text-white hover:shadow-md"
                  >
                    <FaLinkedinIn size={15} />
                  </a>
                )}
                {member.github && member.github !== "#" && (
                  <a
                    href={member.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("{name} on GitHub", { name: member.name })}
                    className="rounded-full bg-blue-50 p-3 text-blue-700 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-slate-900 hover:text-white hover:shadow-md"
                  >
                    <FaGithub size={15} />
                  </a>
                )}
                {member.twitter && member.twitter !== "#" && (
                  <a
                    href={member.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("{name} on X", { name: member.name })}
                    className="rounded-full bg-blue-50 p-3 text-blue-700 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-sky-500 hover:text-white hover:shadow-md"
                  >
                    <FaTwitter size={15} />
                  </a>
                )}
                {member.facebook && member.facebook !== "#" && (
                  <a
                    href={member.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("{name} on Facebook", { name: member.name })}
                    className="rounded-full bg-blue-50 p-3 text-blue-700 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-indigo-700 hover:text-white hover:shadow-md"
                  >
                    <FaFacebookF size={15} />
                  </a>
                )}
              </div>
            </motion.article>
          ))}
        </motion.div>
      </div>
    </section>
  );
}