// app/api/signup/route.js
import { NextResponse } from "next/server";
// import bcrypt from "bcryptjs";
import User from "@/models/User"; // updated schema with role + active
import { connectDB } from "@/lib/mongodb";
import { getSystemSettings } from "@/lib/systemSettings";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+().\s-]*$/;

export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const name =
      typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
    const normalizedEmail =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const confirmPassword =
      typeof body.confirmPassword === "string" ? body.confirmPassword : "";

    if (name.length < 2 || name.length > 100) {
      return NextResponse.json(
        { error: "Enter a name between 2 and 100 characters." },
        { status: 400 }
      );
    }
    if (normalizedEmail.length > 254 || !EMAIL_PATTERN.test(normalizedEmail)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    if (
      phone.length > 30 ||
      phone.replace(/\D/g, "").length < 7 ||
      !PHONE_PATTERN.test(phone)
    ) {
      return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
    }
    if (
      password.trim().length === 0 ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters and no more than 72 bytes." },
        { status: 400 }
      );
    }
    if (confirmPassword !== password) {
      return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
    }

    const systemSettings = await getSystemSettings();
    if (!systemSettings.publicRegistration) {
      return NextResponse.json(
        { error: "Public registration is currently disabled." },
        { status: 403 }
      );
    }

    await connectDB();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    const newUser = await User.create({
      name,
      email: normalizedEmail,
      phone,
      password,
      role: "USER",
      active: true,
    });

    return NextResponse.json(
      {
        message: "User registered successfully!",
        user: {
          id: newUser._id,
          name: newUser.name,
          email: newUser.email,
          phone: newUser.phone,
          role: newUser.role,
          active: newUser.active,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }
    console.error("Signup error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
