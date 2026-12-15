import { NextResponse } from "next/server";
import mongoose from "mongoose";
import cloudinary from "@/lib/cloudinary";
import { connectDB } from "@/lib/mongodb";
import { getEmployeeSelfServiceContext } from "@/lib/employeeSelfService";
import Employee from "@/models/Employee";

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid document ID." },
        { status: 400 }
      );
    }
    await connectDB();
    const result = await getEmployeeSelfServiceContext(request, "+documents");
    if (result.response) return result.response;
    const document = result.employee.documents.id(id);
    if (!document) {
      return NextResponse.json(
        { success: false, error: "Document not found." },
        { status: 404 }
      );
    }

    const deletion = await cloudinary.uploader.destroy(document.publicId, {
      resource_type: "raw",
      type: "authenticated",
    });
    if (!["ok", "not found"].includes(deletion?.result)) {
      throw new Error("The document service did not confirm file deletion.");
    }
    await Employee.updateOne(
      { _id: result.employee._id, organizationId: result.organization._id },
      { $pull: { documents: { _id: document._id } } }
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete employee document:", error);
    return NextResponse.json(
      { success: false, error: "Unable to delete your document." },
      { status: 500 }
    );
  }
}
