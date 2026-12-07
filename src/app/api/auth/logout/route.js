import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: "Logged out successfully",
  });

  response.cookies.set("token", "", {
    httpOnly: true,
    expires: new Date(0),
    path: "/",
  });
  response.cookies.set("mfa_challenge", "", {
    httpOnly: true,
    expires: new Date(0),
    path: "/api/auth/mfa",
  });

  return response;
}