import { getDashboardAccessFromToken } from "@/lib/dashboardModuleAuth";

export async function requireCareerCandidate(request) {
  const access = await getDashboardAccessFromToken(
    request.cookies.get("token")?.value
  );

  if (access.error) {
    return {
      candidate: null,
      response: Response.json(
        {
          success: false,
          error: "Sign in with an active candidate account to apply.",
        },
        { status: 401 }
      ),
    };
  }

  if (access.user.role !== "USER") {
    return {
      candidate: null,
      response: Response.json(
        {
          success: false,
          error: "Only candidate accounts can apply to posted jobs.",
        },
        { status: 403 }
      ),
    };
  }

  return { candidate: access.user, response: null };
}
