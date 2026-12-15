import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import {
  EmployeeDocumentValidationError,
  getEmployeeDocumentUrl,
  MAX_EMPLOYEE_DOCUMENT_BYTES,
  uploadEmployeeDocument,
} from "@/lib/employeeDocumentUpload";
import { getEmployeeSelfServiceContext } from "@/lib/employeeSelfService";
import Employee from "@/models/Employee";

function serializeDocument(document) {
  return {
    id: String(document._id),
    name: document.name,
    mimeType: document.mimeType,
    size: document.size,
    uploadedAt: document.uploadedAt,
    url: getEmployeeDocumentUrl(document.publicId),
  };
}

export async function GET(request) {
  try {
    await connectDB();
    const result = await getEmployeeSelfServiceContext(request, "+documents");
    if (result.response) return result.response;
    return NextResponse.json(
      {
        success: true,
        data: (result.employee.documents || [])
          .slice()
          .sort((a, b) => b.uploadedAt - a.uploadedAt)
          .map(serializeDocument),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load employee documents:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load your documents." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_EMPLOYEE_DOCUMENT_BYTES + 128 * 1024) {
      return NextResponse.json(
        { success: false, error: "Choose a file no larger than 10 MB." },
        { status: 413 }
      );
    }
    if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
      return NextResponse.json(
        { success: false, error: "Upload a file using multipart form data." },
        { status: 415 }
      );
    }
    let formData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { success: false, error: "Submit a valid document file." },
        { status: 400 }
      );
    }
    await connectDB();
    const result = await getEmployeeSelfServiceContext(request, "+documents");
    if (result.response) return result.response;
    const uploaded = await uploadEmployeeDocument(formData.get("file"));
    const employee = await Employee.findOneAndUpdate(
      { _id: result.employee._id, organizationId: result.organization._id },
      { $push: { documents: uploaded } },
      { returnDocument: "after", runValidators: true }
    ).select("+documents");
    if (!employee) {
      return NextResponse.json(
        { success: false, error: "Employee profile not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      {
        success: true,
        data: serializeDocument(employee.documents.at(-1)),
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof EmployeeDocumentValidationError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }
    console.error("Failed to upload employee document:", error);
    return NextResponse.json(
      { success: false, error: "Unable to upload your document." },
      { status: 500 }
    );
  }
}
