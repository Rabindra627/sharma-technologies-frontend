import { Buffer } from "node:buffer";
import cloudinary from "@/lib/cloudinary";

export const MAX_EMPLOYEE_DOCUMENT_BYTES = 10 * 1024 * 1024;

const FILE_SIGNATURES = {
  "application/pdf": (data) => data.subarray(0, 5).toString("ascii") === "%PDF-",
  "image/jpeg": (data) =>
    data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff,
  "image/png": (data) =>
    data.length >= 8 &&
    data.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    ),
  "image/webp": (data) =>
    data.length >= 12 &&
    data.subarray(0, 4).toString("ascii") === "RIFF" &&
    data.subarray(8, 12).toString("ascii") === "WEBP",
};

export class EmployeeDocumentValidationError extends Error {}

export async function uploadEmployeeDocument(file) {
  if (
    !file ||
    typeof file.arrayBuffer !== "function" ||
    !Object.hasOwn(FILE_SIGNATURES, file.type) ||
    file.size < 1 ||
    file.size > MAX_EMPLOYEE_DOCUMENT_BYTES
  ) {
    throw new EmployeeDocumentValidationError(
      "Choose a PDF, JPG, PNG, or WebP file no larger than 10 MB."
    );
  }

  const data = Buffer.from(await file.arrayBuffer());
  if (!FILE_SIGNATURES[file.type](data)) {
    throw new EmployeeDocumentValidationError(
      "The uploaded file does not match its file format."
    );
  }

  const upload = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "employee-documents",
        resource_type: "raw",
        type: "authenticated",
        access_mode: "authenticated",
        use_filename: false,
        unique_filename: true,
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    stream.end(data);
  });

  if (!upload?.public_id) {
    throw new Error("The document service did not return a file ID.");
  }

  return {
    publicId: upload.public_id,
    name: file.name.slice(0, 180),
    mimeType: file.type,
    size: file.size,
    uploadedAt: new Date(),
  };
}

export function getEmployeeDocumentUrl(publicId) {
  return cloudinary.url(publicId, {
    resource_type: "raw",
    type: "authenticated",
    sign_url: true,
    secure: true,
  });
}
