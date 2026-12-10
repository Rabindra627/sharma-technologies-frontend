"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";
import {
  Briefcase,
  CalendarCheck2,
  Building2,
  FolderKanban,
  Mail,
  SquarePen,
  Users,
  WalletCards,
} from "lucide-react";

export default function DashboardCards({ stats, modules = [], loading }) {
  const { locale, t } = useDashboardTranslation();
  const shouldReduceMotion = useReducedMotion();
  const cards = [
    {
      title: "Users",
      module: "user-management",
      count: stats?.totalUsers,
      icon: Users,
      color: "from-violet-500 to-purple-600",
    },
    {
      title: "Inquiries",
      module: "inquiries",
      count: stats?.totalEnquiries,
      icon: Mail,
      color: "from-cyan-500 to-blue-600",
    },
    {
      title: "Projects",
      module: "projects",
      count: stats?.totalProjects,
      icon: FolderKanban,
      color: "from-orange-500 to-red-500",
    },
    {
      title: "Clients",
      module: "clients",
      count: stats?.totalClients,
      icon: Briefcase,
      color: "from-emerald-500 to-green-600",
    },
    {
      title: "Blogs",
      module: "blogs",
      count: stats?.totalBlogs,
      icon: SquarePen,
      color: "from-amber-500 to-green-600",
    },
    {
      title: "Career Applications",
      module: "careers",
      count: stats?.totalCareerApplications,
      icon: Briefcase,
      color: "from-sky-500 to-cyan-600",
    },
    {
      title: "Employees",
      module: "employee-management",
      count: stats?.totalEmployees,
      icon: Users,
      color: "from-indigo-500 to-violet-600",
    },
    {
      title: "Departments",
      module: "employee-management",
      count: stats?.totalDepartments,
      icon: Building2,
      color: "from-fuchsia-500 to-violet-600",
    },
    {
      title: "Attendance Records",
      module: "payroll-attendance",
      count: stats?.totalAttendanceRecords,
      icon: CalendarCheck2,
      color: "from-teal-500 to-emerald-600",
    },
    {
      title: "Payroll Records",
      module: "payroll-attendance",
      count: stats?.totalPayrollRecords,
      icon: WalletCards,
      color: "from-rose-500 to-pink-600",
    },
  ];
  const visibleCards = cards.filter((card) => modules.includes(card.module));

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {visibleCards.map((card, index) => {
        const Icon = card.icon;

        return (
          <motion.article
            key={card.title}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.2,
              delay: shouldReduceMotion ? 0 : index * 0.04,
            }}
            whileHover={
              shouldReduceMotion
                ? undefined
                : {
                    y: -7,
                    scale: 1.02,
                    transition: { type: "spring", stiffness: 360, damping: 24 },
                  }
            }
            whileFocus={
              shouldReduceMotion
                ? undefined
                : {
                    y: -7,
                    scale: 1.02,
                    transition: { type: "spring", stiffness: 360, damping: 24 },
                  }
            }
            tabIndex={0}
            className="group relative min-w-0 overflow-hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-[border-color,box-shadow] duration-300 hover:border-violet-200 hover:shadow-xl hover:shadow-violet-500/10 focus-visible:border-violet-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-900 dark:hover:shadow-violet-500/10 dark:focus-visible:ring-offset-slate-950 motion-reduce:transition-none"
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-gradient-to-br ${card.color} opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-20 group-focus-visible:opacity-20 motion-reduce:transition-none`}
            />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                  {t(card.title)}
                </p>
                <p className="mt-1 text-2xl font-bold leading-tight text-slate-900 dark:text-slate-100">
                  {loading
                    ? "—"
                    : Number(card.count || 0).toLocaleString(locale)}
                </p>
              </div>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r ${card.color} text-white shadow-sm transition-[transform,box-shadow] duration-300 group-hover:-rotate-3 group-hover:scale-110 group-hover:shadow-md group-hover:shadow-violet-500/25 group-focus-visible:-rotate-3 group-focus-visible:scale-110 group-focus-visible:shadow-md group-focus-visible:shadow-violet-500/25 motion-reduce:transition-none motion-reduce:group-hover:rotate-0 motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:rotate-0 motion-reduce:group-focus-visible:scale-100`}
              >
                <Icon size={16} aria-hidden="true" />
              </div>
            </div>
          </motion.article>
        );
      })}
    </div>
  );
}
