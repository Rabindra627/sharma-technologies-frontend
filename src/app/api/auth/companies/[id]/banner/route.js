import mongoose from "mongoose";
import { NextResponse } from "next/server";
import {
  BlogImageValidationError,
  MAX_BLOG_IMAGE_BYTES,
  uploadBlogImage,
} from "@/lib/blogImageUpload";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import { connectDB } from "@/lib/mongodb";
import Organization from "@/models/Organization";

const MAX_UPLOAD_REQUEST_BYTES = MAX_BLOG_IMAGE_BYTES + 512 * 1024;

async function getCompany(request, id) {
  const access = await requireDashboardModule(request, "company-management");
  if (access.response) return { response: access.response };
  if (!access.isAdmin) {
    return {
      response: NextResponse.json(
        { success: false, error: "Only administrators can update company banners." },
        { status: 403 }
      ),
    };
  }
  if (!mongoose.isValidObjectId(id)) {
    return {
      response: NextResponse.json(
        { success: false, error: "Invalid company ID." },
        { status: 400 }
      ),
    };
  }

  await connectDB();
  const company = await Organization.findById(id);
  if (!company) {
    return {
      response: NextResponse.json(
        { success: false, error: "Company not found." },
        { status: 404 }
      ),
    };
  }
  return { company };
}

export async function POST(request, { params }) {
  try {
    const { id } = await params;
    const result = await getCompany(request, id);
    if (result.response) return result.response;

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_UPLOAD_REQUEST_BYTES) {
      return NextResponse.json(
        { success: false, error: "Choose an image no larger than 5 MB." },
        { status: 413 }
      );
    }
    if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
      return NextResponse.json(
        { success: false, error: "Submit the company banner as multipart form data." },
        { status: 415 }
      );
    }

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { success: false, error: "Submit a valid company banner." },
        { status: 400 }
      );
    }

    const bannerUrl = await uploadBlogImage(
      formData.get("banner"),
      `company-banners/${String(result.company._id)}`
    );
    result.company.bannerUrl = bannerUrl;
    await result.company.save();
    return NextResponse.json({
      success: true,
      data: result.company,
      message: "Company banner updated successfully.",
    });
  } catch (error) {
    if (error instanceof BlogImageValidationError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }
    console.error("Failed to update company banner:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update company banner." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const result = await getCompany(request, id);
    if (result.response) return result.response;

    result.company.bannerUrl = "";
    await result.company.save();
    return NextResponse.json({
      success: true,
      data: result.company,
      message: "Company banner removed.",
    });
  } catch (error) {
    console.error("Failed to remove company banner:", error);
    return NextResponse.json(
      { success: false, error: "Failed to remove company banner." },
      { status: 500 }
    );
  }
}
