export const DASHBOARD_MODULES = [
  {
    id: "dashboard",
    label: "Dashboard",
    sortOrder: 0,
    navigation: {
      label: "Dashboard",
      icon: "LayoutDashboard",
      sortOrder: 0,
      items: [{ label: "Overview", href: "/dashboard" }],
    },
  },
  {
    id: "user-management",
    label: "User Management",
    sortOrder: 5,
    navigation: {
      label: "User Management",
      icon: "Users",
      sortOrder: 5,
      items: [{ label: "All Users", href: "/dashboard/manage-users" }],
    },
  },
  {
    id: "company-management",
    label: "Company Management",
    sortOrder: 7,
    navigation: {
      label: "Company Management",
      icon: "Building2",
      sortOrder: 7,
      items: [{ label: "Companies", href: "/dashboard/companies" }],
    },
  },
  {
    id: "projects",
    label: "Projects",
    sortOrder: 10,
    navigation: {
      label: "Projects Management",
      icon: "FolderKanban",
      sortOrder: 30,
      items: [
        { label: "Active Projects", href: "/dashboard/projects" },
        { label: "Archived", href: "/dashboard/projects/archived" },
      ],
    },
  },
  {
    id: "inquiries",
    label: "Inquiries",
    sortOrder: 20,
    navigation: {
      label: "Inquiries Management",
      icon: "Mail",
      sortOrder: 10,
      items: [{ label: "Active Enquiry", href: "/dashboard/inquiries" }],
    },
  },
  {
    id: "careers",
    label: "Careers",
    sortOrder: 30,
    navigation: {
      label: "Careers Management",
      icon: "Briefcase",
      sortOrder: 20,
      items: [
        { label: "Job posts", href: "/dashboard/careers/jobs" },
        { label: "Applications", href: "/dashboard/careers" },
      ],
    },
  },
  {
    id: "employee-management",
    label: "Employee Management",
    sortOrder: 35,
    navigation: {
      label: "Employee Management",
      icon: "Users",
      sortOrder: 25,
      items: [
        { label: "Employees", href: "/dashboard/employees" },
        { label: "Departments", href: "/dashboard/departments" },
      ],
    },
  },
  {
    id: "payroll-attendance",
    label: "Payroll & Attendance Management",
    sortOrder: 36,
    navigation: {
      label: "Payroll & Attendance",
      icon: "WalletCards",
      sortOrder: 26,
      items: [
        { label: "Payroll & Attendance", href: "/dashboard/payroll-attendance" },
      ],
    },
  },
  {
    id: "finance-management",
    label: "Finance Management",
    sortOrder: 37,
    navigation: {
      label: "Finance Management",
      icon: "Landmark",
      sortOrder: 27,
      items: [{ label: "Finance Operations", href: "/dashboard/finance" }],
    },
  },
  {
    id: "clients",
    label: "Clients",
    sortOrder: 40,
    navigation: {
      label: "Clients Management",
      icon: "Briefcase",
      sortOrder: 40,
      items: [{ label: "All Clients", href: "/dashboard/clients" }],
    },
  },
  {
    id: "blogs",
    label: "Blogs",
    sortOrder: 50,
    navigation: {
      label: "Blogs Management",
      icon: "SquarePen",
      sortOrder: 50,
      items: [
        { label: "All Blogs", href: "/dashboard/blogs" },
        { label: "Comment moderation", href: "/dashboard/blogs/comments" },
      ],
    },
  },
];

export const DASHBOARD_MODULE_IDS = DASHBOARD_MODULES.map((module) => module.id);
