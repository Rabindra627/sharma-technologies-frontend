export const CONTENT_LANGUAGES = ["ne", "hi"];

export function localizeContent(record, language) {
  if (!record || !CONTENT_LANGUAGES.includes(language)) return record;

  const translatedFields = record.translations?.[language];
  if (!translatedFields || typeof translatedFields !== "object") return record;

  return {
    ...record,
    ...Object.fromEntries(
      Object.entries(translatedFields).filter(
        ([, value]) => typeof value === "string" && value.trim()
      )
    ),
  };
}
