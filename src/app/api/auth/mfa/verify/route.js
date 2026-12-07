import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { jwtVerify } from "jose";
import { connectDB } from "@/lib/mongodb";
import { getSystemSettings } from "@/lib/systemSettings";
import { decryptMfaSecret, MfaConfigurationError, verifyTotp } from "@/lib/totp";
import User from "@/models/User";

export async function POST(request) {
  const challengeToken = request.cookies.get("mfa_challenge")?.value;
  if (!challengeToken) {
    return NextResponse.json(
      { error: "Your MFA sign-in expired. Sign in again." },
      { status: 401 }
    );
  }

  let payload;
  try {
    const verifiedChallenge = await jwtVerify(
      challengeToken,
      new TextEncoder().encode(process.env.JWT_SECRET)
    );
    payload = verifiedChallenge.payload;
  } catch {
    const response = NextResponse.json(
      { error: "Your MFA sign-in expired. Sign in again." },
      { status: 401 }
    );
    response.cookies.set("mfa_challenge", "", {
      httpOnly: true,
      expires: new Date(0),
      path: "/api/auth/mfa",
    });
    return response;
  }

  if (payload.purpose !== "mfa_challenge" || typeof payload.userId !== "string") {
    const response = NextResponse.json(
      { error: "Invalid MFA sign-in challenge." },
      { status: 401 }
    );
    response.cookies.set("mfa_challenge", "", {
      httpOnly: true,
      expires: new Date(0),
      path: "/api/auth/mfa",
    });
    return response;
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }
  if (!body || typeof body.code !== "string") {
    return NextResponse.json(
      { error: "Enter the 6-digit authenticator code." },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const user = await User.findById(payload.userId).select(
      "name email role active mfaEnabled +mfaSecretEncrypted +mfaLoginAttempts +mfaLoginLockedUntil"
    );
    if (!user || user.active === false || !user.mfaEnabled || !user.mfaSecretEncrypted) {
      return NextResponse.json(
        { error: "MFA is not available for this account." },
        { status: 403 }
      );
    }

    if (user.mfaLoginLockedUntil?.getTime() > Date.now()) {
      return NextResponse.json(
        { error: "MFA verification is temporarily locked. Try again later." },
        { status: 429 }
      );
    }

    if (!verifyTotp(decryptMfaSecret(user.mfaSecretEncrypted), body.code)) {
      user.mfaLoginAttempts += 1;
      if (user.mfaLoginAttempts >= 5) {
        user.mfaLoginAttempts = 0;
        user.mfaLoginLockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await user.save();
      return NextResponse.json(
        {
          error:
            user.mfaLoginLockedUntil?.getTime() > Date.now()
              ? "MFA verification is locked for 15 minutes after repeated failures."
              : "That authenticator code is invalid. Try the current code.",
        },
        {
          status: user.mfaLoginLockedUntil?.getTime() > Date.now() ? 429 : 401,
        }
      );
    }

    user.mfaLoginAttempts = 0;
    user.mfaLoginLockedUntil = undefined;
    await user.save();

    const settings = await getSystemSettings();
    const sessionTimeoutMinutes = settings.sessionTimeoutMinutes;
    const token = jwt.sign(
      { userId: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: `${sessionTimeoutMinutes}m` }
    );
    const response = NextResponse.json({
      message: "Authentication successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        token,
        avatarUrl: user.avatarUrl,
      },
    });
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
    if (error instanceof MfaConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("MFA sign-in verification error:", error);
    return NextResponse.json(
      { error: "Unable to verify your authenticator code." },
      { status: 500 }
    );
  }
}
