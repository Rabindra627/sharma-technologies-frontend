import DashboardModuleGuard from "@/app/dashboard/DashboardModuleGuard";

export default function DepartmentsLayout({ children }) {
  return (
    <DashboardModuleGuard module="employee-management">
      {children}
    </DashboardModuleGuard>
  );
}
