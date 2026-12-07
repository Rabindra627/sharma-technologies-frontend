import DashboardModuleGuard from "@/app/dashboard/DashboardModuleGuard";

export default function ProjectsLayout({ children }) {
  return (
    <DashboardModuleGuard module="projects">
      {children}
    </DashboardModuleGuard>
  );
}
