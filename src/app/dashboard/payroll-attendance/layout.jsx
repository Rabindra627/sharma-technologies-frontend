import DashboardModuleGuard from "@/app/dashboard/DashboardModuleGuard";

export default function PayrollAttendanceLayout({ children }) {
  return (
    <DashboardModuleGuard module="payroll-attendance">
      {children}
    </DashboardModuleGuard>
  );
}
