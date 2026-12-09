"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";
import { translateDashboardText } from "@/lib/dashboardTranslations";
import UserAssignmentPicker from "@/app/dashboard/UserAssignmentPicker";

export default function RecordAssignmentEditor({
  module,
  recordId,
  assignedUserIds = [],
  users = [],
  project = null,
  onSaved,
  usersError = "",
}) {
  const { language, t } = useDashboardTranslation();
  const [selectedIds, setSelectedIds] = useState(assignedUserIds.map(String));
  const [managerUserId, setManagerUserId] = useState(
    project?.managerUserId ? String(project.managerUserId) : ""
  );
  const [teamName, setTeamName] = useState(project?.teamName || "");
  const [projectType, setProjectType] = useState(
    project?.projectType || "client-facing"
  );
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    setIsSaving(true);
    try {
      const body = { module, recordId, assignedUserIds: selectedIds };
      if (module === "projects") {
        body.managerUserId = managerUserId || null;
        body.teamName = teamName;
        body.projectType = projectType;
      }

      const response = await fetch("/api/auth/assignments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to update record assignments.");
      }
      onSaved?.(result.data);
      toast.success(t("Assignments saved."));
    } catch (error) {
      console.error("Record assignment update failed:", error);
      toast.error(
        translateDashboardText(
          language,
          error.message || "Unable to update record assignments."
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      {module === "projects" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t("Project type")}
            <select
              value={projectType}
              onChange={(event) => setProjectType(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            >
              <option value="client-facing">{t("Client-facing")}</option>
              <option value="internal">{t("Internal")}</option>
            </select>
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t("Team name")}
            <input
              value={teamName}
              onChange={(event) => setTeamName(event.target.value)}
              maxLength={120}
              className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
              placeholder={t("e.g. Platform Development")}
            />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 sm:col-span-2">
            {t("Project manager")}
            <select
              value={managerUserId}
              onChange={(event) => {
                const nextManagerId = event.target.value;
                setManagerUserId(nextManagerId);
                if (nextManagerId && !selectedIds.includes(nextManagerId)) {
                  setSelectedIds((current) => [...current, nextManagerId]);
                }
              }}
              className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            >
              <option value="">{t("Unassigned")}</option>
              {users.map((user) => (
                <option key={user._id} value={String(user._id)}>
                  {user.name} · {user.email}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <UserAssignmentPicker
        users={users}
        value={selectedIds}
        onChange={(nextIds) =>
          setSelectedIds(
            managerUserId && !nextIds.includes(managerUserId)
              ? [...nextIds, managerUserId]
              : nextIds
          )
        }
        error={usersError}
        label={module === "projects" ? "Project team members" : "Responsible users"}
      />
      <div className="flex justify-end">
        <button
          type="button"
          onClick={save}
          disabled={isSaving}
          className="rounded-lg bg-purple-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
        >
          {t(isSaving ? "Saving..." : "Save assignments")}
        </button>
      </div>
    </div>
  );
}
