import DashboardModuleGuard from "@/app/dashboard/DashboardModuleGuard";

export default function ClientsLayout({ children }) {
  return (
    <DashboardModuleGuard module="clients">
      {children}
    </DashboardModuleGuard>
  );
}
