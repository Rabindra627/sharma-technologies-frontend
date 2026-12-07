import { requireDashboardAdminPage } from "@/lib/dashboardAdminPageAuth";
import RolesPermissionsDashboard from "./RolesPermissionsDashboard";

export default async function RolesPermissionsPage() {
  await requireDashboardAdminPage();
  return <RolesPermissionsDashboard />;
}
