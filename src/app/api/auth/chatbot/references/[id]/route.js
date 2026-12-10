import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";
import ChatbotReference from "@/models/ChatbotReference";

export async function PATCH(request, { params }) {
  const access = await requireDashboardModule(request, "inquiries");
  if (access.response) return access.response;

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return Response.json(
      { success: false, error: "Invalid reference ID." },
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
  const updates = {};

  if (
    !question ||
    question.length > 200 ||
    !answerText ||
    answerText.length > 2000 ||
    rawAnswer.length > 50_000 ||
    answer.length > 50_000 ||
    keywords.length === 0 ||
    keywords.length > 20 ||
    keywords.some((keyword) => keyword.length > 80) ||
    typeof body?.active !== "boolean"
  ) {
    return Response.json(
      { success: false, error: "Provide a valid question, answer, keywords, and active state." },
      { status: 422 }
    );
  }
  updates.question = question;
  updates.answer = answer;
  updates.keywords = [...new Set(keywords)];
  updates.active = body.active;

  try {
    await connectDB();
    const reference = await ChatbotReference.findByIdAndUpdate(
      id,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    ).lean();
    if (!reference) {
      return Response.json(
        { success: false, error: "Reference not found." },
        { status: 404 }
      );
    }
    return Response.json({
      success: true,
      data: {
        id: reference._id.toString(),
        question: reference.question,
        answer: reference.answer,
        keywords: reference.keywords,
        active: reference.active,
        updatedAt: reference.updatedAt,
      },
    });
  } catch (error) {
    console.error("Failed to update chatbot reference:", error);
    return Response.json(
      { success: false, error: "Unable to update this chatbot reference." },
      { status: 500 }
    );
  }
}
