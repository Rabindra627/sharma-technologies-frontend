import { requireDashboardAdminPage } from "@/lib/dashboardAdminPageAuth";
import CommentsDashboard from "./CommentsDashboard";

export default async function BlogCommentsPage() {
  await requireDashboardAdminPage();
  return <CommentsDashboard />;
}
