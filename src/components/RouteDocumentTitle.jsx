"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

const BRAND = "Sharma Technologies";

const PAGE_TITLES = {
  "/": "Home",
  "/career": "Careers",
  "/blogs": "Blogs",
  "/dashboard": "Dashboard",
  "/dashboard/manage-users": "Manage Users",
  "/dashboard/manage-users/roles": "Roles & Permissions",
  "/dashboard/companies": "Companies",
  "/dashboard/departments": "Departments",
  "/dashboard/employees": "Employees",
  "/dashboard/clients": "Clients",
  "/dashboard/projects": "Projects",
  "/dashboard/inquiries": "Inquiries",
  "/dashboard/inquiries/assistant": "Inquiry Assistant",
  "/dashboard/finance": "Finance",
  "/dashboard/payroll-attendance": "Payroll & Attendance",
  "/dashboard/careers": "Careers",
  "/dashboard/careers/jobs": "Job Posts",
  "/dashboard/blogs": "Blogs",
  "/dashboard/blogs/comments": "Blog Comments",
  "/dashboard/profile": "Profile",
  "/dashboard/settings": "Settings",
  "/attendance/check-in": "Attendance Check-in",
};

function humanize(value) {
  return value
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getPageTitle(pathname) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];

  if (pathname.startsWith("/career/apply/")) return "Apply for Job";
  if (pathname.startsWith("/blogs/")) return "Blog Details";
  if (pathname.startsWith("/services/")) return "Service Details";

  if (pathname.startsWith("/dashboard/")) {
    const segments = pathname.split("/").filter(Boolean);
    return humanize(segments[segments.length - 1] || "dashboard");
  }

  return humanize(pathname.split("/").filter(Boolean).pop() || "home");
}

export default function RouteDocumentTitle() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    const normalizedPathname =
      pathname?.length > 1 ? pathname.replace(/\/+$/, "") : pathname || "/";
    const targetTitle = `${BRAND} | ${getPageTitle(normalizedPathname)}`;

    const applyTitle = () => {
      if (document.title !== targetTitle) {
        document.title = targetTitle;
      }

      const titleElement = document.head.querySelector("title");
      if (titleElement && titleElement.textContent !== targetTitle) {
        titleElement.textContent = targetTitle;
      }
    };

    applyTitle();

    const observer = new MutationObserver(applyTitle);
    observer.observe(document.head, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    const titleCheck = window.setInterval(applyTitle, 250);

    return () => {
      observer.disconnect();
      window.clearInterval(titleCheck);
    };
  }, [pathname]);

  return null;
}
