import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ensureTenant, audit } from "@/lib/telehealth";
import TelehealthMessage from "@/models/TelehealthMessage";

export async function GET(request) {
  try {
    await connectDB();
    const tenantId = await ensureTenant(request);
    const consultationId = new URL(request.url).searchParams.get("consultationId");
    const filter = { tenantId, ...(consultationId ? { consultationId } : {}) };
    const data = await TelehealthMessage.find(filter).sort({ createdAt: 1 }).limit(200);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Telehealth messages GET failed:", error);
    return NextResponse.json({ success: false, error: "Failed to load messages." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await connectDB();
    const tenantId = await ensureTenant(request);
    const body = await request.json();
    if (!body.body || !["patient", "doctor", "system"].includes(body.senderRole)) {
      return NextResponse.json({ success: false, error: "Valid sender role and message body are required." }, { status: 400 });
    }
    const message = await TelehealthMessage.create({ tenantId, ...body });
    await audit(tenantId, "message_sent", "message", String(message._id), "success", { senderRole: body.senderRole });
    return NextResponse.json({ success: true, data: message }, { status: 201 });
  } catch (error) {
    console.error("Telehealth messages POST failed:", error);
    return NextResponse.json({ success: false, error: "Failed to send message." }, { status: 500 });
  }
}
