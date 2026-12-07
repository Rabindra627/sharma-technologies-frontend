import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireDashboardModulePage } from "@/lib/dashboardModuleAuth";
import BlogsManager from "./BlogsManager";

export default async function BlogsPage() {
  const token = (await cookies()).get("token")?.value;
  if (!(await requireDashboardModulePage(token, "blogs"))) redirect("/");
  return <BlogsManager />;
}
