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

const BLOG_TRANSLATION_LIMITS = {
  title: 200,
  description: 1000,
  category: 80,
  readTime: 50,
  content: 100000,
};

function normalizeBlogTranslations(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { data: null, error: "Every blog post needs complete Nepali and Hindi translations." };
  }

  const unknownLanguage = Object.keys(value).find(
    (language) => !["ne", "hi"].includes(language)
  );
  if (unknownLanguage) {
    return { data: null, error: "Choose a supported translation language." };
  }

  const translations = {};
  for (const language of ["ne", "hi"]) {
    const translatedFields = value[language];
    if (
      !translatedFields ||
      typeof translatedFields !== "object" ||
      Array.isArray(translatedFields)
    ) {
      return { data: null, error: "Every blog post needs complete Nepali and Hindi translations." };
    }

    const unknownField = Object.keys(translatedFields).find(
      (field) => !Object.hasOwn(BLOG_TRANSLATION_LIMITS, field)
    );
    if (unknownField) {
      return { data: null, error: "The blog post contains an unsupported translated field." };
    }

    translations[language] = {};
    for (const [field, maxLength] of Object.entries(BLOG_TRANSLATION_LIMITS)) {
      const value = translatedFields[field];
      if (typeof value !== "string") {
        return { data: null, error: "Every blog post needs complete Nepali and Hindi translations." };
      }

      const trimmedValue = value.trim();
      const isRichText = field === "description" || field === "content";
      const richTextLimit = field === "description" ? 50_000 : 500_000;
      if (isRichText && trimmedValue.length > richTextLimit) {
        return {
          data: null,
          error: "A translated rich-text field is too large.",
        };
      }
      const plainValue = isRichText
        ? getRichTextText(trimmedValue).trim()
        : trimmedValue;
      if (!plainValue || plainValue.length > maxLength) {
        return { data: null, error: "A translated field exceeds the character limit." };
      }

      translations[language][field] = isRichText
        ? sanitizeRichText(trimmedValue)
        : trimmedValue;
    }
  }

  return { data: translations, error: null };
}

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

  let rawTranslations;
  try {
    rawTranslations = JSON.parse(formData.get("translations") || "");
  } catch {
    return {
      data: null,
      error: "Every blog post needs complete Nepali and Hindi translations.",
    };
  }
  const normalizedTranslations = normalizeBlogTranslations(rawTranslations);
  if (normalizedTranslations.error) {
    return { data: null, error: normalizedTranslations.error };
  }
  data.translations = normalizedTranslations.data;

  return { data, error: null };
}
