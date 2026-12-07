// app/api/login/route.js
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "@/models/User"; // updated schema with role + active
import { connectDB } from "@/lib/mongodb";
import { getSystemSettings } from "@/lib/systemSettings";

export async function POST(request) {
  try {
    await connectDB();
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password required" }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+mfaLoginLockedUntil"
    );

    if (!user) {
      return NextResponse.json({ error: "Invalid login credentials" }, { status: 401 });
    }

    // Check if account is active
    if (!user.active) {
      return NextResponse.json({ error: "Account is deactivated" }, { status: 403 });
    }

    // Compare password
    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) {
      return NextResponse.json({ error: "Invalid login credentials" }, { status: 401 });
    }

    const systemSettings = await getSystemSettings();
    if (user.role === "ADMIN" && systemSettings.twoFactorEnforced && !user.mfaEnabled) {
      return NextResponse.json(
        { error: "MFA enrollment is required before this administrator can sign in." },
        { status: 403 }
      );
    }

    if (user.role === "ADMIN" && user.mfaEnabled) {
      if (user.mfaLoginLockedUntil?.getTime() > Date.now()) {
        return NextResponse.json(
          { error: "MFA verification is temporarily locked. Try again later." },
          { status: 429 }
        );
      }

      const challengeToken = jwt.sign(
        { userId: user._id, purpose: "mfa_challenge" },
        process.env.JWT_SECRET,
        { expiresIn: "5m" }
      );
      const response = NextResponse.json({
        message: "Authenticator verification required",
        requiresMfa: true,
      });
      response.cookies.set("mfa_challenge", challengeToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 5 * 60,
        path: "/api/auth/mfa",
      });
      return response;
    }

    const sessionTimeoutMinutes = systemSettings.sessionTimeoutMinutes;
    const token = jwt.sign(
      { userId: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: `${sessionTimeoutMinutes}m` }
    );

    // Build response
    const response = NextResponse.json(
      {
        message: "Authentication successful",
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          token: token,
          avatarUrl: user.avatarUrl,
        },
      },
      { status: 200 }
    );

    // Set secure HttpOnly cookie
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: sessionTimeoutMinutes * 60,
      path: "/",
    });
    response.cookies.set("mfa_challenge", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 0,
      path: "/api/auth/mfa",
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
