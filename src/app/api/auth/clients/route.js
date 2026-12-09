import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import Client from "@/models/Client";
import User from "@/models/User";

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "clients");
    if (access.response) return access.response;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const archived = searchParams.get("archived") === "true";
    const filter = {
      archived: archived ? true : { $ne: true },
      ...(access.isAdmin ? {} : { assignedUserIds: access.user._id }),
    };
    const [clients, analyticsRows] = await Promise.all([
      Client.find(filter)
        .select("+assignedUserIds")
        .sort({ createdAt: -1 }),
      Client.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalClients: { $sum: 1 },
            pipelineRevenue: {
              $sum: { $ifNull: ["$pipelineBudget", 0] },
            },
            goodAccounts: {
              $sum: {
                $cond: [{ $eq: ["$accountHealth", "Good"] }, 1, 0],
              },
            },
            fairAccounts: {
              $sum: {
                $cond: [{ $eq: ["$accountHealth", "Fair"] }, 1, 0],
              },
            },
            atRiskAccounts: {
              $sum: {
                $cond: [{ $eq: ["$accountHealth", "At Risk"] }, 1, 0],
              },
            },
          },
        },
        { $project: { _id: 0 } },
      ]),
    ]);
    return NextResponse.json(
      {
        success: true,
        data: clients,
        analytics: analyticsRows[0] || {
          totalClients: 0,
          pipelineRevenue: 0,
          goodAccounts: 0,
          fairAccounts: 0,
          atRiskAccounts: 0,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Failed to load clients:", error);
    return NextResponse.json({ success: false, error: "Failed to load clients." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const access = await requireDashboardModule(request, "clients");
    if (access.response) return access.response;

    await connectDB();
    const body = await request.json();
    const assignedUserIds = access.isAdmin
      ? [...new Set((Array.isArray(body.assignedUserIds) ? body.assignedUserIds : []).map(String))]
      : [access.user._id.toString()];
    if (
      access.isAdmin &&
      assignedUserIds.some((userId) => !/^[a-f\d]{24}$/i.test(userId))
    ) {
      return NextResponse.json({ success: false, error: "Choose valid assigned users." }, { status: 400 });
    }
    const activeUsers = assignedUserIds.length
      ? await User.find({ _id: { $in: assignedUserIds }, active: { $ne: false } }).select("_id")
      : [];
    if (activeUsers.length !== assignedUserIds.length) {
      return NextResponse.json({ success: false, error: "Assignments can only be made to active users." }, { status: 400 });
    }

    const newClient = await Client.create({
      companyName: body.companyName,
      industry: body.industry,
      accountHealth: body.accountHealth,
      accountDirector: body.accountDirector,
      pipelineBudget: body.pipelineBudget,
      liaisonEmail: body.liaisonEmail,
      assignedUserIds,
    });

    return NextResponse.json({ success: true, data: newClient, message: "Client created successfully." }, { status: 201 });
  } catch (error) {
    console.error("Failed to create client:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}