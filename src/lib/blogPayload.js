import { getRichTextText, sanitizeRichText } from "@/lib/richText";

const BLOG_FIELD_LIMITS = {
  title: 200,
  description: 1000,
  author: 100,
  category: 80,
  readTime: 50,
  slug: 160,
  content: 100000,
};

export function normalizeBlogPayload(formData) {
  const data = {};

  for (const [field, maxLength] of Object.entries(BLOG_FIELD_LIMITS)) {
    const value = formData.get(field);
    if (typeof value !== "string") {
      return { data: null, error: "All blog fields are required." };
    }

    const trimmedValue = value.trim();
    const isRichText = field === "description" || field === "content";
    if (isRichText && trimmedValue.length > 500_000) {
      return { data: null, error: `${field} formatting is too large.` };
    }
    const plainValue = isRichText
      ? getRichTextText(trimmedValue).trim()
      : trimmedValue;
    if (!plainValue || plainValue.length > maxLength) {
      return {
        data: null,
        error: `${field.charAt(0).toUpperCase()}${field.slice(1)} is required and must be no longer than ${maxLength} characters.`,
      };
    }
    if (isRichText) {
      const sanitizedValue = sanitizeRichText(trimmedValue);
      const storageLimit = field === "content" ? 1_000_000 : 50_000;
      if (sanitizedValue.length > storageLimit) {
        return { data: null, error: `${field} formatting is too large.` };
      }
      data[field] = sanitizedValue;
    } else {
      data[field] = trimmedValue;
    }
  }

  data.slug = data.slug.toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug)) {
    return {
      data: null,
      error: "Use lowercase letters, numbers, and hyphens for the blog slug.",
    };
  }

  return { data, error: null };
}
