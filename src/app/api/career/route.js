import { Buffer } from "node:buffer";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { CAREER_AREAS } from "@/lib/career";
import { requireCareerCandidate } from "@/lib/careerApplicantAuth";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";
import CareerApplication from "@/models/CareerApplication";
import JobPost from "@/models/JobPost";

const MAX_RESUME_BYTES = 4 * 1024 * 1024;
const MAX_BODY_BYTES = MAX_RESUME_BYTES + 64 * 1024;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+().\-\s]*$/;
const RESUME_FORMATS = {
  pdf: {
    contentType: "application/pdf",
    signature: (data) => data.subarray(0, 5).toString("ascii") === "%PDF-",
  },
  doc: {
    contentType: "application/msword",
    signature: (data) =>
      data
        .subarray(0, 8)
        .equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])),
  },
  docx: {
    contentType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    signature: (data) =>
      data.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])),
  },
};

function isHttpUrl(value) {
  if (!value) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function badRequest(error) {
  return NextResponse.json({ success: false, error }, { status: 400 });
}

export async function POST(request) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { success: false, error: "The application and resume must be under 4 MB." },
      { status: 413 }
    );
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() || "";
  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json(
      { success: false, error: "Please submit the application with its resume file." },
      { status: 415 }
    );
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return badRequest("Please submit a valid application.");
  }

  const textFields = [
    "fullName",
    "email",
    "phone",
    "areaOfInterest",
    "jobPostId",
    "portfolioUrl",
    "linkedinUrl",
    "message",
    "privacyConsent",
  ];
  if (
    textFields.some((field) => {
      const value = formData.get(field);
      return value !== null && typeof value !== "string";
    })
  ) {
    return badRequest("Check the format of your application details.");
  }

  const submittedName = String(formData.get("fullName") || "")
    .trim()
    .replace(/\s+/g, " ");
  const submittedEmail = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  const phone = String(formData.get("phone") || "").trim();
  const jobPostId = String(formData.get("jobPostId") || "").trim();
  const areaOfInterest = String(
    formData.get("areaOfInterest") || (jobPostId ? "Other" : "")
  ).trim();
  const portfolioUrl = String(formData.get("portfolioUrl") || "").trim();
  const linkedinUrl = String(formData.get("linkedinUrl") || "").trim();
  const rawMessage = String(formData.get("message") || "").trim();
  if (rawMessage.length > 50_000) {
    return badRequest("Your introduction formatting is too large.");
  }
  const messageText = getRichTextText(rawMessage).trim();
  const message = sanitizeRichText(rawMessage);
  if (message.length > 50_000) {
    return badRequest("Your introduction formatting is too large.");
  }
  const privacyConsent = formData.get("privacyConsent") === "true";
  const resumeFile = formData.get("resumeFile");

  if (jobPostId && !mongoose.isValidObjectId(jobPostId)) {
    return badRequest("Choose a valid job opening.");
  }

  let candidate = null;
  if (jobPostId) {
    try {
      const access = await requireCareerCandidate(request);
      if (access.response) return access.response;
      candidate = access.candidate;
    } catch (error) {
      console.error("Career applicant verification failed:", error);
      return NextResponse.json(
        { success: false, error: "Unable to verify your candidate account." },
        { status: 500 }
      );
    }
  }

  const fullName = candidate?.name || submittedName;
  const email = candidate?.email?.trim().toLowerCase() || submittedEmail;

  if (fullName.length < 2 || fullName.length > 100) {
    return badRequest("Enter a name between 2 and 100 characters.");
  }
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return badRequest("Enter a valid email address.");
  }
  if (phone.length > 30 || !PHONE_PATTERN.test(phone)) {
    return badRequest("Enter a valid phone number.");
  }
  if (!CAREER_AREAS.includes(areaOfInterest)) {
    return badRequest("Choose a valid area of interest.");
  }
  if (
    portfolioUrl.length > 2048 ||
    linkedinUrl.length > 2048 ||
    !isHttpUrl(portfolioUrl) ||
    !isHttpUrl(linkedinUrl)
  ) {
    return badRequest("Portfolio and LinkedIn links must be valid HTTP or HTTPS URLs.");
  }
  if (messageText.length < 20 || messageText.length > 2000) {
    return badRequest("Your introduction must be between 20 and 2,000 characters.");
  }
  if (!privacyConsent) {
    return badRequest("Please consent to storing your details for application review.");
  }
  if (
    !resumeFile ||
    typeof resumeFile === "string" ||
    typeof resumeFile.arrayBuffer !== "function" ||
    resumeFile.size === 0
  ) {
    return badRequest("Please attach a PDF, DOC, or DOCX resume.");
  }
  if (resumeFile.size > MAX_RESUME_BYTES) {
    return NextResponse.json(
      { success: false, error: "Resume files must be no larger than 4 MB." },
      { status: 413 }
    );
  }

  const extension = resumeFile.name.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
  const resumeFormat = RESUME_FORMATS[extension];
  if (!resumeFormat) {
    return badRequest("Only PDF, DOC, and DOCX resumes are accepted.");
  }
  if (
    resumeFile.type &&
    resumeFile.type !== resumeFormat.contentType &&
    resumeFile.type !== "application/octet-stream"
  ) {
    return badRequest("The resume file type does not match its extension.");
  }

  let resumeData;
  try {
    resumeData = Buffer.from(await resumeFile.arrayBuffer());
  } catch {
    return badRequest("We could not read the uploaded resume file.");
  }
  if (!resumeFormat.signature(resumeData)) {
    return badRequest("The uploaded file does not appear to be a valid resume.");
  }

  const resumeFileName = (resumeFile.name.split(/[\\/]/).pop() || "")
    .replace(/[\u0000-\u001f\u007f"]/g, "_")
    .slice(0, 150);

  try {
    await connectDB();
    const jobPost = jobPostId
      ? await JobPost.findOne({ _id: jobPostId, status: "active" })
          .select("title")
          .lean()
      : null;
    if (jobPostId && !jobPost) {
      return badRequest("This job opening is no longer accepting applications.");
    }

    await CareerApplication.create({
      fullName,
      email,
      phone,
      areaOfInterest,
      jobPost: jobPost?._id || null,
      candidateUser: candidate?._id || null,
      jobTitle: jobPost?.title || "",
      portfolioUrl,
      linkedinUrl,
      message,
      privacyConsent: true,
      resumeFile: {
        fileName: resumeFileName || `resume.${extension}`,
        contentType: resumeFormat.contentType,
        size: resumeFile.size,
        data: resumeData,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Thanks for applying. Your application has been received.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Career application submission failed:", error);
    return NextResponse.json(
      {
        success: false,
        error: "We could not submit your application right now. Please try again later.",
      },
      { status: 500 }
    );
  }
}
