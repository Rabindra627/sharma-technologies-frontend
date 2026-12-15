import { createHash, randomBytes } from "node:crypto";
import { connectDB } from "@/lib/mongodb";
import ChatConversation from "@/models/ChatConversation";
import { getAssistantReply, serializeConversation } from "@/lib/chatbotResponses";
import { getDashboardAccessFromToken } from "@/lib/dashboardModuleAuth";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";

const SESSION_COOKIE = "sharma_chat_session";
const RETENTION_DAYS = 90;
const MAX_MESSAGE_LENGTH = 2000;

function hashSessionToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function jsonResponse(data, status = 200, sessionToken = null) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (sessionToken) {
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    headers.append(
      "Set-Cookie",
      `${SESSION_COOKIE}=${sessionToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${RETENTION_DAYS * 24 * 60 * 60}${secure}`
    );
  }
  return Response.json(data, { status, headers });
}

export async function GET(request) {
  try {
    const sessionToken = request.cookies.get(SESSION_COOKIE)?.value;
    if (!sessionToken) return jsonResponse({ success: true, data: null });

    await connectDB();
    const conversation = await ChatConversation.findOne({
      sessionHash: hashSessionToken(sessionToken),
      expiresAt: { $gt: new Date() },
    }).lean();
    if (!conversation) return jsonResponse({ success: true, data: null });

    return jsonResponse({
      success: true,
      data: serializeConversation(conversation),
    });
  } catch (error) {
    console.error("Failed to load chatbot conversation:", error);
    return jsonResponse(
      { success: false, error: "Unable to load your chat. Please try again." },
      500
    );
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      { success: false, error: "Request body must be valid JSON." },
      400
    );
  }

  const rawMessage =
    typeof body?.message === "string" ? body.message.trim() : "";
  const messageText = getRichTextText(rawMessage).trim();
  const message = sanitizeRichText(rawMessage);
  if (message.length > 50_000) {
    return jsonResponse(
      { success: false, error: "Your message formatting is too large." },
      422
    );
  }
  if (
    !messageText ||
    messageText.length > MAX_MESSAGE_LENGTH ||
    rawMessage.length > 50_000
  ) {
    return jsonResponse(
      {
        success: false,
        error: `Your message must be between 1 and ${MAX_MESSAGE_LENGTH} characters.`,
      },
      422
    );
  }

  const currentSession = request.cookies.get(SESSION_COOKIE)?.value;
  const sessionToken = currentSession || randomBytes(32).toString("base64url");
  const sessionHash = hashSessionToken(sessionToken);

  try {
    await connectDB();
    const access = await getDashboardAccessFromToken(
      request.cookies.get("token")?.value
    );
    const authenticatedUser = access.error ? null : access.user;
    const now = new Date();
    let conversation = await ChatConversation.findOne({
      sessionHash,
      expiresAt: { $gt: now },
    });
    const isNewConversation = !conversation;

    if (!conversation) {
      await ChatConversation.deleteOne({
        sessionHash,
        expiresAt: { $lte: now },
      });
      const visitorName = authenticatedUser
        ? authenticatedUser.name.trim()
        : typeof body?.name === "string"
          ? body.name.trim()
          : "";
      const visitorEmail = authenticatedUser
        ? authenticatedUser.email.trim().toLowerCase()
        : typeof body?.email === "string"
          ? body.email.trim().toLowerCase()
          : "";
      if (
        visitorName.length < 2 ||
        visitorName.length > 100 ||
        visitorEmail.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(visitorEmail)
      ) {
        return jsonResponse(
          {
            success: false,
            error: "Enter your name and a valid email address to start chatting.",
          },
          422
        );
      }

      conversation = new ChatConversation({
        sessionHash,
        visitorName,
        visitorEmail,
        expiresAt: new Date(Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000),
      });
    }

    const reply = await getAssistantReply(messageText);
    conversation.messages.push({ role: "visitor", content: message });
    conversation.messages.push({
      role: "assistant",
      content: reply.content,
      senderName: "Sharma Technologies Assistant",
    });
    conversation.expiresAt = new Date(
      Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000
    );
    if (!reply.matchedReference) {
      conversation.status = "open";
    } else if (isNewConversation || conversation.status === "closed") {
      conversation.status = "answered";
    }
    await conversation.save();

    return jsonResponse(
      { success: true, data: serializeConversation(conversation) },
      200,
      currentSession ? null : sessionToken
    );
  } catch (error) {
    console.error("Failed to process chatbot message:", error);
    return jsonResponse(
      { success: false, error: "Unable to send your message. Please try again." },
      500
    );
  }
}
