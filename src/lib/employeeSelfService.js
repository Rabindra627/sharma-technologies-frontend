import { getDashboardAccessFromToken } from "@/lib/dashboardModuleAuth";
import { getEmployeeForUser } from "@/lib/attendance";
import { getUserOrganization } from "@/lib/organizations";

export async function getEmployeeSelfServiceContext(request, select = "") {
  const access = await getDashboardAccessFromToken(
    request.cookies.get("token")?.value
  );
  if (access.error) {
    return {
      response: Response.json(
        { success: false, error: "Sign in to continue." },
        { status: 401 }
      ),
    };
  }

  const organization = await getUserOrganization(access.user);
  const employee = await getEmployeeForUser(
    access.user,
    organization._id,
    select
  );
  if (!employee) {
    return {
      response: Response.json(
        { success: false, error: "Your account is not linked to an employee profile." },
        { status: 403 }
      ),
    };
  }

  return { employee, organization };
}
