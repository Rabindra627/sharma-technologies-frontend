import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";
import ChatbotReference from "@/models/ChatbotReference";

function parseReference(body) {
  const question =
    typeof body?.question === "string" ? body.question.trim() : "";
  const rawAnswer = typeof body?.answer === "string" ? body.answer.trim() : "";
  const answerText = getRichTextText(rawAnswer).trim();
  const answer = sanitizeRichText(rawAnswer);
  const keywords = Array.isArray(body?.keywords)
    ? body.keywords
        .filter((keyword) => typeof keyword === "string")
        .map((keyword) => keyword.trim().toLowerCase())
        .filter(Boolean)
    : [];
  const uniqueKeywords = [...new Set(keywords)];

  if (
    !question ||
    question.length > 200 ||
    !answerText ||
    answerText.length > 2000 ||
    rawAnswer.length > 50_000 ||
    answer.length > 50_000 ||
    uniqueKeywords.length === 0 ||
    uniqueKeywords.length > 20 ||
    uniqueKeywords.some((keyword) => keyword.length > 80)
  ) {
    return { error: "Add a question, answer, and 1 to 20 keywords." };
  }

  return {
    data: {
      question,
      answer,
      keywords: uniqueKeywords,
    },
  };
}

export async function POST(request) {
  const access = await requireDashboardModule(request, "inquiries");
  if (access.response) return access.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { success: false, error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const { data, error } = parseReference(body);
  if (error) {
    return Response.json({ success: false, error }, { status: 422 });
  }

  try {
    await connectDB();
    const reference = await ChatbotReference.create(data);
    return Response.json(
      { success: true, data: { ...data, id: reference._id.toString(), active: true } },
      { status: 201 }
    );
  } catch (saveError) {
    console.error("Failed to create chatbot reference:", saveError);
    return Response.json(
      { success: false, error: "Unable to save this chatbot reference." },
      { status: 500 }
    );
  }
}
