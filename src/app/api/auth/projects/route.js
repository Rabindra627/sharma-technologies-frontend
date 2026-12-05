import { NextResponse } from "next/server";
import Project from "@/models/Project";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import { validateProjectPayload } from "@/lib/projectPayload";

export async function GET(request) {
  try {
    const authError = await requireDashboardAdmin(request);
    if (authError) return authError;

    const projects = await Project.find({}).sort({ createdAt: -1 });
    return NextResponse.json({ success: true, data: projects }, { status: 200 });
  } catch (error) {
    console.error("Failed to load projects:", error);
    return NextResponse.json({ success: false, error: "Failed to load projects." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const authError = await requireDashboardAdmin(request);
    if (authError) return authError;

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: "Request body must be valid JSON." }, { status: 400 });
    }

    const { data, error } = validateProjectPayload(body);
    if (error) {
      return NextResponse.json({ success: false, error }, { status: 422 });
    }

    const project = await Project.create(data);
    return NextResponse.json(
      { success: true, message: "Project successfully created.", data: project },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create project:", error);
    if (error.name === "ValidationError") {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    if (error.code === 11000) {
      return NextResponse.json(
        { success: false, error: "A project with this generated ID already exists. Please retry." },
        { status: 409 }
      );
    }
    return NextResponse.json({ success: false, error: "Failed to create project." }, { status: 500 });
  }
}
