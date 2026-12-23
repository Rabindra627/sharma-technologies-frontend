import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import TelehealthTenant from "@/models/TelehealthTenant";

export async function GET() {
  await connectDB();
  const data = await TelehealthTenant.find({}).sort({ name: 1 });
  return NextResponse.json({ success: true, data });
}

export async function POST(request) {
  await connectDB();
  const body = await request.json();
  if (!body.tenantId || !body.name) {
    return NextResponse.json({ success: false, error: "tenantId and name are required." }, { status: 400 });
  }
  const tenant = await TelehealthTenant.findOneAndUpdate(
    { tenantId: String(body.tenantId).trim().toLowerCase() },
    { $set: { name: body.name, type: body.type || "clinic", active: body.active !== false } },
    { upsert: true, new: true, runValidators: true }
  );
  return NextResponse.json({ success: true, data: tenant }, { status: 201 });
}
