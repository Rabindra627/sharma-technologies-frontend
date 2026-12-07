import { requireDashboardAdminPage } from "@/lib/dashboardAdminPageAuth";

export default async function SettingsLayout({ children }) {
  await requireDashboardAdminPage();
  return children;
}
