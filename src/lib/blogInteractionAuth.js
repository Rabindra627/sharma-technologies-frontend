import mongoose from "mongoose";
import { jwtVerify } from "jose";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

async function resolveBlogUser(request) {
  const token = request.cookies.get("token")?.value;
  if (!token) return { access: "unauthenticated" };

  let payload;
  try {
    const verifiedToken = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.JWT_SECRET)
    );
    payload = verifiedToken.payload;
  } catch {
    return { access: "unauthenticated" };
  }

  if (
    payload.role !== "USER" ||
    typeof payload.userId !== "string" ||
    !mongoose.isValidObjectId(payload.userId)
  ) {
    return { access: "forbidden" };
  }

  await connectDB();
  const user = await User.findById(payload.userId)
    .select("name avatarUrl role active")
    .lean();
  if (!user || user.role !== "USER" || user.active === false) {
    return { access: "forbidden" };
  }

  return { access: "authorized", user };
}

export async function requireBlogUser(request) {
  const result = await resolveBlogUser(request);
  if (result.access === "unauthenticated") {
    return {
      user: null,
      error: Response.json(
        { success: false, error: "Sign in to interact with blog posts." },
        { status: 401 }
      ),
    };
  }
  if (result.access !== "authorized") {
    return {
      user: null,
      error: Response.json(
        { success: false, error: "An active user account is required." },
        { status: 403 }
      ),
    };
  }

  return { user: result.user, error: null };
}

export async function getOptionalBlogUserId(request) {
  const result = await resolveBlogUser(request);
  return result.access === "authorized" ? result.user._id : null;
}
