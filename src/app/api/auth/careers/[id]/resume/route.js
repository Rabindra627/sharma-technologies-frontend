import { Buffer } from "node:buffer";
import mongoose from "mongoose";
import CareerApplication from "@/models/CareerApplication";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";

export async function GET(request, { params }) {
  try {
    const access = await requireDashboardModule(request, "careers");
    if (access.response) return access.response;

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return Response.json(
        { success: false, error: "Invalid application ID." },
        { status: 400 }
      );
    }

    const filter = access.isAdmin
      ? { _id: id }
      : { _id: id, assignedUserIds: access.user._id };
    const application = await CareerApplication.findOne(filter)
      .select("resumeFile")
      .lean();
    if (!application?.resumeFile?.data) {
      return Response.json(
        { success: false, error: "Resume file not found." },
        { status: 404 }
      );
    }

    const resume = application.resumeFile;
    const resumeData = Buffer.isBuffer(resume.data)
      ? resume.data
      : Buffer.from(
          typeof resume.data.value === "function"
            ? resume.data.value()
            : resume.data
        );
    if (!resumeData.length) {
      return Response.json(
        { success: false, error: "Resume file is empty." },
        { status: 404 }
      );
    }

    const fileName =
      resume.fileName.split(/[\\/]/).pop()?.replace(/[\u0000-\u001f\u007f]/g, "_") ||
      "resume";
    const safeFileName = fileName.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 150);
    const encodedFileName = encodeURIComponent(fileName).replace(
      /[!'()*]/g,
      (character) =>
        `%${character.charCodeAt(0).toString(16).toUpperCase()}`
    );
    const disposition =
      resume.contentType === "application/pdf" ? "inline" : "attachment";

    return new Response(new Uint8Array(resumeData), {
      headers: {
        "Content-Type": resume.contentType,
        "Content-Length": String(resumeData.length),
        "Content-Disposition": `${disposition}; filename="${safeFileName}"; filename*=UTF-8''${encodedFileName}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Failed to download career resume:", error);
    return Response.json(
      { success: false, error: "Unable to download the resume." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
