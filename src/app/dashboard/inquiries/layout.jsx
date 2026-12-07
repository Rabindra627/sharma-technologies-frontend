import DashboardModuleGuard from "@/app/dashboard/DashboardModuleGuard";

export default function InquiriesLayout({ children }) {
  return (
    <DashboardModuleGuard module="inquiries">
      {children}
    </DashboardModuleGuard>
  );
}
