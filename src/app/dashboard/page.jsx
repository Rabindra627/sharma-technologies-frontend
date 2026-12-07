import DashboardModuleGuard from "@/app/dashboard/DashboardModuleGuard";
import DashboardOverview from "@/app/dashboard/DashboardOverview";

export default function DashboardPage() {
  return (
    <DashboardModuleGuard module="dashboard">
      <DashboardOverview />
    </DashboardModuleGuard>
  );
}
