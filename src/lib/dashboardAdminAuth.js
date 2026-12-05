import { jwtVerify } from "jose";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

export async function requireDashboardAdmin(request) {
  const token = request.cookies.get("token")?.value;
  if (!token) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload;
  try {
    const verifiedToken = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.JWT_SECRET)
    );
    payload = verifiedToken.payload;
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (payload.role !== "ADMIN" || typeof payload.userId !== "string") {
    return Response.json({ error: "Admin access required" }, { status: 403 });
  }

  await connectDB();
  const admin = await User.findById(payload.userId).select("role active").lean();
  if (!admin || admin.role !== "ADMIN" || admin.active === false) {
    return Response.json({ error: "Admin access required" }, { status: 403 });
  }

  return null;
}
