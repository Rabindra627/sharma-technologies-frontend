import DashboardModuleGuard from "@/app/dashboard/DashboardModuleGuard";

export default function FinanceLayout({ children }) {
  return (
    <DashboardModuleGuard module="finance-management">
      {children}
    </DashboardModuleGuard>
  );
}
