import {
  JOB_POST_STATUSES,
  JOB_POST_TYPES,
  JOB_POST_WORK_MODES,
} from "@/lib/jobPostOptions";
import { getRichTextText, sanitizeRichText } from "@/lib/richText";

const TEXT_LIMITS = {
  title: 120,
  department: 80,
  location: 120,
  experienceLevel: 80,
  salaryRange: 120,
  summary: 300,
  description: 5000,
  requirements: 5000,
  responsibilities: 5000,
};

const REQUIRED_TEXT_FIELDS = ["title", "location", "summary", "description"];
const SELECT_FIELDS = {
  employmentType: JOB_POST_TYPES,
  workMode: JOB_POST_WORK_MODES,
  status: JOB_POST_STATUSES,
};
const RICH_TEXT_FIELDS = new Set([
  "summary",
  "description",
  "requirements",
  "responsibilities",
]);

function normalizeTranslations(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { data: null, error: "Job post translations are invalid." };
  }

  const unknownLanguage = Object.keys(value).find(
    (language) => !["ne", "hi"].includes(language)
  );
  if (unknownLanguage) {
    return { data: null, error: "Choose a supported translation language." };
  }

  const translations = {};
  for (const language of ["ne", "hi"]) {
    const translatedFields =
      value[language] === undefined ? {} : value[language];
    if (
      !translatedFields ||
      typeof translatedFields !== "object" ||
      Array.isArray(translatedFields)
    ) {
      return { data: null, error: "Job post translations are invalid." };
    }

    const unknownField = Object.keys(translatedFields).find(
      (field) => !Object.hasOwn(TEXT_LIMITS, field)
    );
    if (unknownField) {
      return { data: null, error: "The job post contains an unsupported translated field." };
    }

    translations[language] = {};
    for (const [field, value] of Object.entries(translatedFields)) {
      if (typeof value !== "string") {
        return { data: null, error: "Job post translations must contain text values." };
      }

      const rawValue = value.trim();
      if (RICH_TEXT_FIELDS.has(field) && rawValue.length > 50_000) {
        return {
          data: null,
          error: "A translated rich-text field is too large.",
        };
      }
      const plainValue = RICH_TEXT_FIELDS.has(field)
        ? getRichTextText(rawValue).trim()
        : rawValue;
      if (plainValue.length > TEXT_LIMITS[field]) {
        return {
          data: null,
          error: "A translated field exceeds the character limit.",
        };
      }

      translations[language][field] = RICH_TEXT_FIELDS.has(field)
        ? sanitizeRichText(rawValue)
        : rawValue;
    }
  }

  return { data: translations, error: null };
}

export function validateJobPostTranslations(job) {
  if (job.status !== "active") return null;

  for (const language of ["ne", "hi"]) {
    for (const field of Object.keys(TEXT_LIMITS)) {
      const sourceValue = job[field];
      const translatedValue = job.translations?.[language]?.[field];
      const sourceText = RICH_TEXT_FIELDS.has(field)
        ? getRichTextText(sourceValue || "").trim()
        : String(sourceValue || "").trim();
      const translatedText = RICH_TEXT_FIELDS.has(field)
        ? getRichTextText(translatedValue || "").trim()
        : String(translatedValue || "").trim();
      if (sourceText && !translatedText) {
        return "Add complete Nepali and Hindi translations before activating a job post.";
      }
    }
  }

  return null;
}

export function normalizeJobPostPayload(payload, partial = false) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { data: null, error: "Submit valid job post details." };
  }

  const allowedFields = [
    ...Object.keys(TEXT_LIMITS),
    ...Object.keys(SELECT_FIELDS),
    "translations",
  ];
  const unknownField = Object.keys(payload).find(
    (field) => !allowedFields.includes(field)
  );
  if (unknownField) {
    return { data: null, error: `Unknown job post field: ${unknownField}.` };
  }

  const data = {};
  for (const [field, maxLength] of Object.entries(TEXT_LIMITS)) {
    if (!Object.hasOwn(payload, field)) continue;
    if (typeof payload[field] !== "string") {
      return { data: null, error: `${field} must be text.` };
    }

    const rawValue = payload[field].trim();
    if (RICH_TEXT_FIELDS.has(field) && rawValue.length > 50_000) {
      return { data: null, error: `${field} formatting is too large.` };
    }
    const plainValue = RICH_TEXT_FIELDS.has(field)
      ? getRichTextText(rawValue).trim()
      : rawValue;
    if (plainValue.length > maxLength) {
      return {
        data: null,
        error: `${field} must not exceed ${maxLength} characters.`,
      };
    }
    if (REQUIRED_TEXT_FIELDS.includes(field) && !plainValue) {
      return { data: null, error: `${field} is required.` };
    }
    if (RICH_TEXT_FIELDS.has(field) && !plainValue) {
      data[field] = "";
      continue;
    }

    if (RICH_TEXT_FIELDS.has(field)) {
      const sanitizedValue = sanitizeRichText(rawValue);
      if (sanitizedValue.length > 50_000) {
        return { data: null, error: `${field} formatting is too large.` };
      }
      data[field] = sanitizedValue;
    } else {
      data[field] = rawValue;
    }
  }

  for (const [field, options] of Object.entries(SELECT_FIELDS)) {
    if (!Object.hasOwn(payload, field)) continue;
    if (typeof payload[field] !== "string" || !options.includes(payload[field])) {
      return { data: null, error: `Choose a valid ${field}.` };
    }
    data[field] = payload[field];
  }

  if (Object.hasOwn(payload, "translations")) {
    const normalizedTranslations = normalizeTranslations(payload.translations);
    if (normalizedTranslations.error) {
      return { data: null, error: normalizedTranslations.error };
    }
    data.translations = normalizedTranslations.data;
  }

  if (!partial) {
    for (const field of REQUIRED_TEXT_FIELDS) {
      if (!data[field]) {
        return { data: null, error: `${field} is required.` };
      }
    }
    data.department = data.department || "";
    data.experienceLevel = data.experienceLevel || "";
    data.salaryRange = data.salaryRange || "";
    data.requirements = data.requirements || "";
    data.responsibilities = data.responsibilities || "";
    data.employmentType = data.employmentType || "full_time";
    data.workMode = data.workMode || "onsite";
    data.status = data.status || "draft";
  } else if (Object.keys(data).length === 0) {
    return { data: null, error: "Provide at least one job post field to update." };
  }

  return { data, error: null };
}
