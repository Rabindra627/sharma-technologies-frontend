import DashboardModuleGuard from "@/app/dashboard/DashboardModuleGuard";

export default function CompaniesLayout({ children }) {
  return (
    <DashboardModuleGuard module="company-management">
      {children}
    </DashboardModuleGuard>
  );
}
