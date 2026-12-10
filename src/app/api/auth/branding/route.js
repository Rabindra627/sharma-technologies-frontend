import {
  BlogImageValidationError,
  MAX_BLOG_IMAGE_BYTES,
  uploadBlogImage,
} from "@/lib/blogImageUpload";
import { getDashboardAccessFromToken } from "@/lib/dashboardModuleAuth";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import {
  getSystemSettings,
  serializeSystemSettings,
} from "@/lib/systemSettings";
import SystemSettings from "@/models/SystemSettings";

const MAX_UPLOAD_REQUEST_BYTES = MAX_BLOG_IMAGE_BYTES + 512 * 1024;

export async function GET(request) {
  try {
    const access = await getDashboardAccessFromToken(
      request.cookies.get("token")?.value
    );
    if (access.error) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const settings = await getSystemSettings();
    return Response.json(
      {
        siteName: settings.siteName || "Sharma Technologies",
        profileBannerUrl: settings.profileBannerUrl || "",
        language: settings.language || "en",
        theme: settings.theme || "system",
        currency: settings.currency || "USD",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Company branding load error:", error);
    return Response.json(
      { error: "Unable to load company branding." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_UPLOAD_REQUEST_BYTES) {
    return Response.json(
      { error: "Choose an image no larger than 5 MB." },
      { status: 413 }
    );
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() || "";
  if (!contentType.includes("multipart/form-data")) {
    return Response.json(
      { error: "Submit the company banner as multipart form data." },
      { status: 415 }
    );
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Submit a valid company banner." }, { status: 400 });
  }

  try {
    await getSystemSettings();
    const profileBannerUrl = await uploadBlogImage(
      formData.get("banner"),
      "branding"
    );
    const settings = await SystemSettings.findOneAndUpdate(
      { _id: "global" },
      { $set: { profileBannerUrl }, $setOnInsert: { _id: "global" } },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return Response.json(
      { settings: serializeSystemSettings(settings) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof BlogImageValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Company branding upload error:", error);
    return Response.json(
      { error: "Unable to upload the company banner." },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  const authorizationError = await requireDashboardAdmin(request);
  if (authorizationError) return authorizationError;

  try {
    const settings = await SystemSettings.findOneAndUpdate(
      { _id: "global" },
      { $set: { profileBannerUrl: "" }, $setOnInsert: { _id: "global" } },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return Response.json(
      { settings: serializeSystemSettings(settings) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Company branding removal error:", error);
    return Response.json(
      { error: "Unable to remove the company banner." },
      { status: 500 }
    );
  }
}
