import CareerApplicationsDashboard from "./CareerApplicationsDashboard";
import { requireDashboardAdminPage } from "@/lib/dashboardAdminPageAuth";

export default async function CareerApplicationsPage() {
  await requireDashboardAdminPage();
  return <CareerApplicationsDashboard />;
}
