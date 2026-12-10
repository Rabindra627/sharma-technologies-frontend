import mongoose from "mongoose";
import { getRichTextTextLength, sanitizeRichText } from "@/lib/richText";

export function validateAccountTypePayload(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Account type details are required." };
  }

  const data = {};
  if (!partial || body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (name.length < 2 || name.length > 80) {
      return { error: "Account type name must be between 2 and 80 characters." };
    }
    data.name = name;
  }

  if (!partial || body.dashboardRoleId !== undefined) {
    if (
      typeof body.dashboardRoleId !== "string" ||
      !mongoose.isValidObjectId(body.dashboardRoleId)
    ) {
      return { error: "Choose an active dashboard role for this account type." };
    }
    data.dashboardRoleId = body.dashboardRoleId;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string") {
      return { error: "Account type description cannot exceed 500 characters." };
    }

    const description = body.description.trim();
    if (description.length > 10_000) {
      return { error: "Account type description formatting is too large." };
    }

    const sanitizedDescription = sanitizeRichText(description);
    if (
      sanitizedDescription.length > 10_000 ||
      getRichTextTextLength(sanitizedDescription) > 500
    ) {
      return { error: "Account type description cannot exceed 500 characters." };
    }
    data.description = sanitizedDescription;
  }

  if (body.active !== undefined) {
    if (typeof body.active !== "boolean") {
      return { error: "Account type status must be enabled or disabled." };
    }
    data.active = body.active;
  }

  if (partial && Object.keys(data).length === 0) {
    return { error: "Choose account type details to update." };
  }

  if (data.name !== undefined) {
    const key = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    if (!key) return { error: "Enter an account type name using letters or numbers." };
    data.key = key;
  }

  return { data };
}
