import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";
import ChatConversation from "@/models/ChatConversation";
import User from "@/models/User";
import { serializeConversation } from "@/lib/chatbotResponses";

const ALLOWED_STATUSES = ["open", "in_progress", "answered", "closed"];

export async function GET(request, { params }) {
  const access = await requireDashboardModule(request, "inquiries");
  if (access.response) return access.response;

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return Response.json(
      { success: false, error: "Invalid conversation ID." },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const conversation = await ChatConversation.findOne({
      _id: id,
      expiresAt: { $gt: new Date() },
    }).lean();
    if (!conversation) {
      return Response.json(
        { success: false, error: "Conversation not found." },
        { status: 404 }
      );
    }
    return Response.json(
      { success: true, data: serializeConversation(conversation) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load chatbot conversation for support:", error);
    return Response.json(
      { success: false, error: "Unable to load this conversation." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  const access = await requireDashboardModule(request, "inquiries");
  if (access.response) return access.response;

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return Response.json(
      { success: false, error: "Invalid conversation ID." },
      { status: 400 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { success: false, error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const rawMessage =
    typeof body?.message === "string" ? body.message.trim() : "";
  const plainMessage = getRichTextText(rawMessage).trim();
  const message = sanitizeRichText(rawMessage);
  const status =
    typeof body?.status === "string" ? body.status : undefined;
  const typing = typeof body?.typing === "boolean" ? body.typing : undefined;
  if (
    (!plainMessage && !status && typing === undefined) ||
    rawMessage.length > 50_000 ||
    message.length > 50_000 ||
    plainMessage.length > 2000 ||
    (status && !ALLOWED_STATUSES.includes(status))
  ) {
    return Response.json(
      { success: false, error: "Provide a valid reply or conversation status." },
      { status: 422 }
    );
  }

  try {
    await connectDB();
    if (typing !== undefined && !plainMessage && !status) {
      const update = await ChatConversation.updateOne(
        { _id: id, expiresAt: { $gt: new Date() } },
        { $set: { supportTypingAt: typing ? new Date() : null } },
        { timestamps: false }
      );
      if (!update.matchedCount) {
        return Response.json(
          { success: false, error: "Conversation not found." },
          { status: 404 }
        );
      }
      return Response.json({ success: true, typing });
    }

    const conversation = await ChatConversation.findOne({
      _id: id,
      expiresAt: { $gt: new Date() },
    });
    if (!conversation) {
      return Response.json(
        { success: false, error: "Conversation not found." },
        { status: 404 }
      );
    }

    if (plainMessage) {
      const supportProfile = await User.findById(access.user._id)
        .select("avatarUrl")
        .lean();
      conversation.messages.push({
        role: "support",
        content: message,
        senderName: access.user.name || access.user.email,
        senderAvatarUrl: supportProfile?.avatarUrl || "",
      });
      conversation.status = "answered";
      conversation.supportTypingAt = null;
    }
    if (status) {
      conversation.status = status;
      if (status === "closed") conversation.supportTypingAt = null;
    }
    conversation.expiresAt = new Date(
      Date.now() + 90 * 24 * 60 * 60 * 1000
    );
    await conversation.save();

    return Response.json(
      { success: true, data: serializeConversation(conversation) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to update chatbot conversation:", error);
    return Response.json(
      { success: false, error: "Unable to update this conversation." },
      { status: 500 }
    );
  }
}
