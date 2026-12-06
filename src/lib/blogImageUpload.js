import { Buffer } from "node:buffer";
import cloudinary from "@/lib/cloudinary";

export const MAX_BLOG_IMAGE_BYTES = 5 * 1024 * 1024;

const IMAGE_SIGNATURES = {
  "image/jpeg": (data) =>
    data.length >= 3 &&
    data[0] === 0xff &&
    data[1] === 0xd8 &&
    data[2] === 0xff,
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

export class BlogImageValidationError extends Error {}

export async function uploadBlogImage(file, folder = "blogs") {
  if (
    !file ||
    typeof file.arrayBuffer !== "function" ||
    !Object.hasOwn(IMAGE_SIGNATURES, file.type) ||
    file.size < 1 ||
    file.size > MAX_BLOG_IMAGE_BYTES
  ) {
    throw new BlogImageValidationError(
      "Choose a JPG, PNG, or WebP image no larger than 5 MB."
    );
  }

  const data = Buffer.from(await file.arrayBuffer());
  if (!IMAGE_SIGNATURES[file.type](data)) {
    throw new BlogImageValidationError(
      "The uploaded file does not match its image format."
    );
  }

  const result = await new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
      },
      (error, response) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(response);
      }
    );
    uploadStream.end(data);
  });

  if (!result?.secure_url) {
    throw new Error("The image service did not return an image URL.");
  }

  return result.secure_url;
}
