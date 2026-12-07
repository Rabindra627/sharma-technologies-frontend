import { jwtVerify } from "jose";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

export async function getDashboardAdminAccess(token) {
  if (!token) return "unauthenticated";

  let payload;
  try {
    const verifiedToken = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.JWT_SECRET)
    );
    payload = verifiedToken.payload;
  } catch {
    return "unauthenticated";
  }

  if (payload.role !== "ADMIN" || typeof payload.userId !== "string") {
    return "forbidden";
  }

  await connectDB();
  const admin = await User.findById(payload.userId).select("role active").lean();
  if (!admin || admin.role !== "ADMIN" || admin.active === false) {
    return "forbidden";
  }

  return "authorized";
}

export async function requireDashboardAdmin(request) {
  const access = await getDashboardAdminAccess(
    request.cookies.get("token")?.value
  );
  if (access === "unauthenticated") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (access !== "authorized") {
    return Response.json({ error: "Admin access required" }, { status: 403 });
  }

  return null;
}

export async function getDashboardAdminUser(request) {
  const token = request.cookies.get("token")?.value;
  if (!token) {
    return {
      response: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  let payload;
  try {
    const verifiedToken = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.JWT_SECRET)
    );
    payload = verifiedToken.payload;
  } catch {
    return {
      response: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (payload.role !== "ADMIN" || typeof payload.userId !== "string") {
    return {
      response: Response.json(
        { error: "Admin access required" },
        { status: 403 }
      ),
    };
  }

  await connectDB();
  const user = await User.findById(payload.userId).select("name email role active");
  if (!user || user.role !== "ADMIN" || user.active === false) {
    return {
      response: Response.json(
        { error: "Admin access required" },
        { status: 403 }
      ),
    };
  }

  return { user };
}
