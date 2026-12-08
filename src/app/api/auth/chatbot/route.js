import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import ChatConversation from "@/models/ChatConversation";
import ChatbotReference from "@/models/ChatbotReference";

export async function GET(request) {
  const access = await requireDashboardModule(request, "inquiries");
  if (access.response) return access.response;

  try {
    await connectDB();
    const conversations = await ChatConversation.aggregate([
      { $match: { expiresAt: { $gt: new Date() } } },
      { $sort: { updatedAt: -1 } },
      { $limit: 100 },
      {
        $project: {
          visitorName: 1,
          visitorEmail: 1,
          status: 1,
          createdAt: 1,
          updatedAt: 1,
          lastMessage: { $arrayElemAt: ["$messages", -1] },
        },
      },
    ]);
    const references = await ChatbotReference.find()
      .sort({ active: -1, updatedAt: -1 })
      .lean();

    return Response.json(
      {
        success: true,
        conversations: conversations.map((conversation) => {
          const lastMessage = conversation.lastMessage;
          return {
            id: conversation._id.toString(),
            visitorName: conversation.visitorName,
            visitorEmail: conversation.visitorEmail,
            status: conversation.status,
            createdAt: conversation.createdAt,
            updatedAt: conversation.updatedAt,
            lastMessage: lastMessage
              ? {
                  role: lastMessage.role,
                  content: lastMessage.content,
                  createdAt: lastMessage.createdAt,
                }
              : null,
          };
        }),
        references: references.map((reference) => ({
          id: reference._id.toString(),
          question: reference.question,
          keywords: reference.keywords,
          answer: reference.answer,
          active: reference.active,
          updatedAt: reference.updatedAt,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load chatbot dashboard:", error);
    return Response.json(
      { success: false, error: "Unable to load chatbot support data." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
