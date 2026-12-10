import { sanitizeRichText } from "@/lib/richText";

export default function RichTextDisplay({ value, className = "" }) {
  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitizeRichText(value || "") }}
    />
  );
}
