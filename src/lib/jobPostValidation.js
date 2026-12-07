import {
  JOB_POST_STATUSES,
  JOB_POST_TYPES,
  JOB_POST_WORK_MODES,
} from "@/lib/jobPostOptions";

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

export function normalizeJobPostPayload(payload, partial = false) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { data: null, error: "Submit valid job post details." };
  }

  const allowedFields = [...Object.keys(TEXT_LIMITS), ...Object.keys(SELECT_FIELDS)];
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

    const value = payload[field].trim();
    if (value.length > maxLength) {
      return {
        data: null,
        error: `${field} must not exceed ${maxLength} characters.`,
      };
    }
    if (REQUIRED_TEXT_FIELDS.includes(field) && !value) {
      return { data: null, error: `${field} is required.` };
    }

    data[field] = value;
  }

  for (const [field, options] of Object.entries(SELECT_FIELDS)) {
    if (!Object.hasOwn(payload, field)) continue;
    if (typeof payload[field] !== "string" || !options.includes(payload[field])) {
      return { data: null, error: `Choose a valid ${field}.` };
    }
    data[field] = payload[field];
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
