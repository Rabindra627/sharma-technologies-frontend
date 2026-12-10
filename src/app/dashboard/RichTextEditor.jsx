"use client";

import { useEffect, useRef } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  List,
  ListOrdered,
  Underline,
} from "lucide-react";
import {
  getRichTextTextLength,
  sanitizeRichText,
} from "@/lib/richText";

const FORMAT_TOOLS = [
  { command: "bold", label: "Bold", Icon: Bold },
  { command: "italic", label: "Italic", Icon: Italic },
  { command: "underline", label: "Underline", Icon: Underline },
  { command: "insertUnorderedList", label: "Bulleted list", Icon: List },
  { command: "insertOrderedList", label: "Numbered list", Icon: ListOrdered },
];

const ALIGNMENT_TOOLS = [
  { command: "justifyLeft", label: "Align left", Icon: AlignLeft },
  { command: "justifyCenter", label: "Align center", Icon: AlignCenter },
  { command: "justifyRight", label: "Align right", Icon: AlignRight },
];

export default function RichTextEditor({
  id,
  value,
  onChange,
  ariaLabel,
  labelledBy,
  placeholder,
  required = false,
  maxLength,
  includeAlignment = false,
  className = "",
  t = (value) => value,
  readOnly = false,
  compact = false,
}) {
  const editorRef = useRef(null);
  const tools = includeAlignment
    ? [...FORMAT_TOOLS, ...ALIGNMENT_TOOLS]
    : FORMAT_TOOLS;

  useEffect(() => {
    const editor = editorRef.current;
    const sanitizedValue = sanitizeRichText(value || "");
    if (editor && editor.innerHTML !== sanitizedValue) {
      editor.innerHTML = sanitizedValue;
    }
  }, [value]);

  const runCommand = (command) => {
    editorRef.current?.focus();
    document.execCommand(command, false);
    onChange(editorRef.current?.innerHTML || "");
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const text = event.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text);
  };

  const handleInput = (event) => {
    const html = event.currentTarget.innerHTML;
    if (maxLength !== undefined && getRichTextTextLength(html) > maxLength) {
      event.currentTarget.innerHTML = sanitizeRichText(value || "");
      return;
    }
    onChange(html);
  };

  return (
    <div className={`group overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 ${className}`}>
      <div
        role="toolbar"
        aria-label={t("Text formatting tools")}
        className="flex flex-wrap gap-1 border-b border-slate-200 p-1.5 dark:border-slate-700"
      >
        {tools.map(({ command, label, Icon }) => (
          <button
            key={command}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand(command)}
            disabled={readOnly}
            title={t(label)}
            aria-label={t(label)}
            className="rounded-lg p-2 text-slate-500 transition-colors duration-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 dark:text-slate-400 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
          >
            <Icon size={15} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="relative">
        {placeholder && !getRichTextTextLength(value || "") && (
          <span className="pointer-events-none absolute left-3 top-2.5 text-sm text-slate-400 group-focus-within:hidden">
            {placeholder}
          </span>
        )}
        <div
          id={id}
          ref={editorRef}
          contentEditable={!readOnly}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-required={required}
          aria-readonly={readOnly}
          aria-label={ariaLabel}
          aria-labelledby={labelledBy}
          aria-placeholder={placeholder}
          onInput={handleInput}
          data-maxlength={maxLength}
          onPaste={handlePaste}
          className={`${compact ? "min-h-11 max-h-28" : "min-h-28 max-h-52"} resize-y overflow-y-auto whitespace-pre-wrap px-3 py-2.5 text-sm outline-none [&_p]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5`}
        />
      </div>
    </div>
  );
}
