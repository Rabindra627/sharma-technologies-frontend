const ALLOWED_TAGS = new Set([
  "b",
  "strong",
  "i",
  "em",
  "u",
  "p",
  "br",
  "div",
  "ul",
  "ol",
  "li",
  "blockquote",
]);

export function sanitizeRichText(value) {
  if (typeof value !== "string") return "";

  return value
    .replace(/<(\/?)([a-z0-9]+)[^>]*>/gi, (tag, closing, name) => {
      const normalizedName = name.toLowerCase();
      if (!ALLOWED_TAGS.has(normalizedName)) return "";
      return `<${closing}${normalizedName}>`;
    })
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/&lt;(\/?)([a-z0-9]+)&gt;/gi, "<$1$2>")
    .replace(/&amp;(quot|#039|amp|lt|gt);/gi, "&$1;");
}
