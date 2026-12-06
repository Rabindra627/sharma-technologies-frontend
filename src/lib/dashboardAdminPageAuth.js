import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDashboardAdminAccess } from "@/lib/dashboardAdminAuth";

export async function requireDashboardAdminPage() {
  const token = (await cookies()).get("token")?.value;
  const access = await getDashboardAdminAccess(token);
  if (access !== "authorized") redirect("/");
}
