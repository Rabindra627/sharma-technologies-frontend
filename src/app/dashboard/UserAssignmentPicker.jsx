"use client";

import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";

export default function UserAssignmentPicker({
  users,
  value = [],
  onChange,
  label = "Assigned users",
  disabled = false,
  error = "",
}) {
  const { t } = useDashboardTranslation();
  const selectedIds = new Set((value || []).map(String));

  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {t(label)}
      </legend>
      {error ? (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
          {t(error)}
        </p>
      ) : users.length === 0 ? (
        <p className="text-xs text-slate-500">{t("No active users are available.")}</p>
      ) : (
        <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-3 dark:border-slate-800 sm:grid-cols-2">
          {users.map((user) => {
            const userId = String(user._id);
            return (
              <label
                key={userId}
                className="flex min-w-0 items-center gap-2 text-sm text-slate-700 dark:text-slate-300"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.has(userId)}
                  onChange={(event) => {
                    const nextIds = event.target.checked
                      ? [...selectedIds, userId]
                      : [...selectedIds].filter((id) => id !== userId);
                    onChange(nextIds);
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                />
                <span className="truncate">{user.name || user.email}</span>
              </label>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
