import DashboardModuleGuard from "@/app/dashboard/DashboardModuleGuard";

export default function EmployeesLayout({ children }) {
  return (
    <DashboardModuleGuard module="employee-management">
      {children}
    </DashboardModuleGuard>
  );
}
