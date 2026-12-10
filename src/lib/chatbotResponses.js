import ChatbotReference from "@/models/ChatbotReference";
import { sanitizeRichText } from "@/lib/richText";

const FALLBACK_REPLY =
  "Thanks for reaching out to Sharma Technologies. I couldn't find a verified answer in our reference library, so I've sent your question to our support team. They'll reply here as soon as they can.";

export async function getAssistantReply(message) {
  await ChatbotReference.updateOne(
    { key: "company-services" },
    {
      $setOnInsert: {
        key: "company-services",
        question: "What services does Sharma Technologies offer?",
        keywords: [
          "services",
          "what do you offer",
          "enterprise iot",
          "custom web",
          "mobile builds",
          "digital transformation",
        ],
        answer:
          "Sharma Technologies works on enterprise IoT, custom web systems, mobile builds, and digital transformation. Tell us about your goals and our team can help explore a solution.",
        active: true,
      },
    },
    { upsert: true }
  );

  const normalizedMessage = message.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ");
  const references = await ChatbotReference.find({ active: true })
    .select("keywords answer")
    .lean();

  let bestReference = null;
  let bestScore = 0;

  for (const reference of references) {
    let score = 0;
    for (const keyword of reference.keywords) {
      const normalizedKeyword = keyword
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .trim();
      if (
        normalizedKeyword &&
        ` ${normalizedMessage} `.includes(` ${normalizedKeyword} `)
      ) {
        score += normalizedKeyword.includes(" ") ? 5 : 3;
      }
    }

    if (score > bestScore) {
      bestReference = reference;
      bestScore = score;
    }
  }

  return bestReference
    ? { content: sanitizeRichText(bestReference.answer), matchedReference: true }
    : { content: FALLBACK_REPLY, matchedReference: false };
}

export function serializeConversation(conversation) {
  return {
    id: conversation._id.toString(),
    visitorName: conversation.visitorName,
    visitorEmail: conversation.visitorEmail,
    status: conversation.status,
    supportTyping: Boolean(
      conversation.supportTypingAt &&
        Date.now() - new Date(conversation.supportTypingAt).getTime() < 12000
    ),
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
    messages: conversation.messages.map((message) => ({
      role: message.role,
      content: sanitizeRichText(message.content || ""),
      senderName: message.senderName || "",
      senderAvatarUrl: message.senderAvatarUrl || "",
      createdAt: message.createdAt,
    })),
  };
}
