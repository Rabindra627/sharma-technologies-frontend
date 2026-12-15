"use client";

import RichTextEditor from "@/app/dashboard/RichTextEditor";

const LANGUAGES = [
  { value: "ne", label: "Nepali" },
  { value: "hi", label: "Hindi" },
];

export default function LocalizedContentFields({
  fields,
  translations,
  onChange,
  t,
  requireComplete = false,
}) {
  return (
    <section className="space-y-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 dark:border-blue-900/50 dark:bg-blue-950/20">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {t("Translations")}
        </h3>
        <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">
          {t("Add the translated copy for each language. Active content requires complete translations.")}
        </p>
      </div>
      {LANGUAGES.map(({ value: language, label }) => (
        <fieldset
          key={language}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
        >
          <legend className="px-1 text-xs font-bold text-blue-800 dark:text-blue-300">
            {t(label)}
          </legend>
          {fields.map((field) => {
            const fieldValue = translations?.[language]?.[field.name] || "";
            const required =
              requireComplete &&
              (field.required || Boolean(field.sourceValue?.trim()));
            const id = `translation-${language}-${field.name}`;
            return (
              <div
                key={field.name}
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {field.richText ? (
                  <span id={`${id}-label`}>
                    {t(field.label)}
                    {required ? " *" : ""}
                  </span>
                ) : (
                  <label htmlFor={id}>
                    {t(field.label)}
                    {required ? " *" : ""}
                  </label>
                )}
                {field.richText ? (
                  <div className="mt-1.5">
                    <RichTextEditor
                      id={id}
                      value={fieldValue}
                      onChange={(nextValue) =>
                        onChange(language, field.name, nextValue)
                      }
                      labelledBy={`${id}-label`}
                      maxLength={field.maxLength}
                      required={required}
                      compact
                      t={t}
                    />
                  </div>
                ) : (
                  <textarea
                    id={id}
                    value={fieldValue}
                    onChange={(event) =>
                      onChange(language, field.name, event.target.value)
                    }
                    maxLength={field.maxLength}
                    required={required}
                    rows={field.multiline ? 3 : 2}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                )}
              </div>
            );
          })}
        </fieldset>
      ))}
    </section>
  );
}
