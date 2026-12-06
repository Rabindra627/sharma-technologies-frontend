import { requireDashboardAdminPage } from "@/lib/dashboardAdminPageAuth";
import BlogsManager from "./BlogsManager";

export default async function BlogsPage() {
  await requireDashboardAdminPage();
  return <BlogsManager />;
}
