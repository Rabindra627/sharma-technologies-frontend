import DashboardModuleGuard from "@/app/dashboard/DashboardModuleGuard";

export default function ManageUsersLayout({ children }) {
  return (
    <DashboardModuleGuard module="user-management">
      {children}
    </DashboardModuleGuard>
  );
}
