"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LockKeyhole, Plus, Save, ShieldCheck, Trash2, Users } from "lucide-react";
import toast from "react-hot-toast";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";

const EMPTY_ROLE = { name: "", description: "", modules: [] };

async function readJson(response, fallback) {
  const result = await response.json();
  if (!response.ok || result.success === false) {
    throw new Error(result.error || result.message || fallback);
  }
  return result;
}

async function fetchRoleManagementData() {
  const [roleResponse, userResponse, moduleResponse] = await Promise.all([
    fetch("/api/auth/roles", { cache: "no-store", credentials: "include" }),
    fetch("/api/auth/users", { cache: "no-store", credentials: "include" }),
    fetch("/api/auth/dashboard-modules", {
      cache: "no-store",
      credentials: "include",
    }),
  ]);
  const [roleResult, userResult, moduleResult] = await Promise.all([
    readJson(roleResponse, "Unable to load roles."),
    userResponse.json(),
    readJson(moduleResponse, "Unable to load dashboard modules."),
  ]);
  if (!userResponse.ok || !Array.isArray(userResult)) {
    throw new Error(userResult.message || "Unable to load users.");
  }
  if (!Array.isArray(roleResult.data) || !Array.isArray(moduleResult.data)) {
    throw new Error("Unable to load role and module configuration.");
  }
  return {
    roles: roleResult.data,
    users: userResult,
    modules: moduleResult.data,
  };
}

function createAssignmentDrafts(users) {
  return Object.fromEntries(
    users.map((user) => [
      String(user._id),
      (user.roleIds || []).map(String),
    ])
  );
}

export default function RolesPermissionsDashboard() {
  const { t } = useDashboardTranslation();
  const [roles, setRoles] = useState([]);
  const [modules, setModules] = useState([]);
  const [users, setUsers] = useState([]);
  const [assignmentDrafts, setAssignmentDrafts] = useState({});
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [roleDraft, setRoleDraft] = useState(EMPTY_ROLE);
  const [isCreatingRole, setIsCreatingRole] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingRole, setIsSavingRole] = useState(false);
  const [savingUserId, setSavingUserId] = useState("");
  const [error, setError] = useState("");

  const selectedRole = useMemo(
    () => roles.find((role) => role._id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );
  const activeUsers = useMemo(
    () => users.filter((user) => user.active !== false),
    [users]
  );

  const loadData = useCallback(async () => {
    try {
      const {
        roles: loadedRoles,
        users: loadedUsers,
        modules: loadedModules,
      } =
        await fetchRoleManagementData();
      setError("");
      setRoles(loadedRoles);
      setUsers(loadedUsers);
      setModules(loadedModules);
      setAssignmentDrafts(createAssignmentDrafts(loadedUsers));
    } catch (loadError) {
      console.error("Failed to load roles and users:", loadError);
      setError(loadError.message || "Unable to load role configuration.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchRoleManagementData()
      .then(
        ({
          roles: loadedRoles,
          users: loadedUsers,
          modules: loadedModules,
        }) => {
          if (!active) return;
          setError("");
          setRoles(loadedRoles);
          setUsers(loadedUsers);
          setModules(loadedModules);
          setAssignmentDrafts(createAssignmentDrafts(loadedUsers));
        }
      )
      .catch((loadError) => {
        console.error("Failed to load roles and users:", loadError);
        if (active) {
          setError(loadError.message || "Unable to load role configuration.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const beginCreateRole = () => {
    setSelectedRoleId("");
    setRoleDraft(EMPTY_ROLE);
    setIsCreatingRole(true);
  };

  const beginEditRole = (role) => {
    setSelectedRoleId(role._id);
    setRoleDraft({
      name: role.name,
      description: role.description || "",
      modules: role.modules || [],
    });
    setIsCreatingRole(false);
  };

  const toggleModule = (moduleId) => {
    setRoleDraft((current) => ({
      ...current,
      modules: current.modules.includes(moduleId)
        ? current.modules.filter((module) => module !== moduleId)
        : [...current.modules, moduleId],
    }));
  };

  const saveRole = async (event) => {
    event.preventDefault();
    setIsSavingRole(true);
    setError("");
    try {
      const response = await fetch(
        isCreatingRole ? "/api/auth/roles" : `/api/auth/roles/${selectedRoleId}`,
        {
          method: isCreatingRole ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(roleDraft),
        }
      );
      const result = await readJson(response, "Unable to save role.");
      toast.success(t(isCreatingRole ? "Role created." : "Role updated."));
      setIsCreatingRole(false);
      setSelectedRoleId(result.data._id);
      window.dispatchEvent(new Event("dashboard-access-updated"));
      await loadData();
    } catch (saveError) {
      setError(saveError.message || "Unable to save role.");
    } finally {
      setIsSavingRole(false);
    }
  };

  const deleteRole = async () => {
    if (!selectedRole) return;
    setError("");
    try {
      const response = await fetch(`/api/auth/roles/${selectedRole._id}`, {
        method: "DELETE",
        credentials: "include",
      });
      await readJson(response, "Unable to delete role.");
      toast.success(t("Role deleted."));
      setSelectedRoleId("");
      setRoleDraft(EMPTY_ROLE);
      await loadData();
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete role.");
    }
  };

  const toggleUserRole = (userId, roleId) => {
    setAssignmentDrafts((current) => {
      const existing = current[userId] || [];
      return {
        ...current,
        [userId]: existing.includes(roleId)
          ? existing.filter((id) => id !== roleId)
          : [...existing, roleId],
      };
    });
  };

  const saveUserRoles = async (userId) => {
    setSavingUserId(userId);
    setError("");
    try {
      const response = await fetch(`/api/auth/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ roleIds: assignmentDrafts[userId] || [] }),
      });
      await readJson(response, "Unable to update user roles.");
      toast.success(t("User roles saved."));
      window.dispatchEvent(new Event("dashboard-access-updated"));
    } catch (saveError) {
      setError(saveError.message || "Unable to update user roles.");
    } finally {
      setSavingUserId("");
    }
  };

  return (
    <div className="min-h-full space-y-5 bg-slate-50/50 p-0 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <header className="flex flex-col gap-3 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
            <ShieldCheck className="h-6 w-6 text-purple-600 dark:text-purple-400" />
            {t("Roles & Permissions")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("Create roles, grant dashboard module access, and assign multiple roles to users.")}
          </p>
        </div>
        <button
          type="button"
          onClick={beginCreateRole}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-700"
        >
          <Plus size={16} />
          {t("Create role")}
        </button>
      </header>

      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.8fr)]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">{t("Configured roles")}</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold dark:bg-slate-800">
              {roles.length}
            </span>
          </div>
          {isLoading ? (
            <p className="py-5 text-sm text-slate-500">{t("Loading roles...")}</p>
          ) : roles.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-950">
              {t("No custom roles yet. Create one to define module access.")}
            </p>
          ) : (
            <div className="space-y-2">
              {roles.map((role) => (
                <button
                  type="button"
                  key={role._id}
                  onClick={() => beginEditRole(role)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    selectedRoleId === role._id
                      ? "border-purple-300 bg-purple-50 dark:border-purple-800 dark:bg-purple-950/30"
                      : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-950"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{role.name}</span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Users size={13} /> {role.assignedCount || 0}
                    </span>
                  </span>
                  <span className="mt-1 block line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {role.description || t("No responsibility summary.")}
                  </span>
                  <span className="mt-2 block text-[11px] text-purple-700 dark:text-purple-300">
                    {(role.modules || []).length} {t("module(s)")}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold">
                {t(isCreatingRole ? "Create a role" : selectedRole ? "Edit role access" : "Select a role")}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t("Admin accounts always retain full access. Custom roles combine their selected modules.")}
              </p>
            </div>
            {selectedRole && (
              <button
                type="button"
                onClick={deleteRole}
                disabled={selectedRole.assignedCount > 0}
                title={t(selectedRole.assignedCount ? "Unassign this role before deleting it." : "Delete role")}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-900"
              >
                <Trash2 size={14} /> {t("Delete")}
              </button>
            )}
          </div>

          {isCreatingRole || selectedRole ? (
            <form onSubmit={saveRole} className="space-y-4">
              <div>
                <label htmlFor="role-name" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t("Role name")}
                </label>
                <input
                  id="role-name"
                  value={roleDraft.name}
                  onChange={(event) => setRoleDraft((role) => ({ ...role, name: event.target.value }))}
                  maxLength={80}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-purple-500 dark:border-slate-800"
                  placeholder={t("e.g. Project Manager")}
                />
              </div>
              <div>
                <label htmlFor="role-description" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t("Responsibility")}
                </label>
                <textarea
                  id="role-description"
                  value={roleDraft.description}
                  onChange={(event) => setRoleDraft((role) => ({ ...role, description: event.target.value }))}
                  maxLength={500}
                  rows={2}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-purple-500 dark:border-slate-800"
                  placeholder={t("Describe this role’s responsibility")}
                />
              </div>
              <fieldset>
                <legend className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t("Dashboard module access")}
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {modules.map((module) => (
                    <label
                      key={module.id}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm dark:border-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={roleDraft.modules.includes(module.id)}
                        onChange={() => toggleModule(module.id)}
                        className="h-4 w-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                      />
                      {t(module.label)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="submit"
                  disabled={isSavingRole}
                  className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
                >
                  <Save size={15} />
                  {t(isSavingRole ? "Saving..." : isCreatingRole ? "Create role" : "Save changes")}
                </button>
              </div>
            </form>
          ) : (
            <div className="flex min-h-56 items-center justify-center rounded-xl border border-dashed border-slate-300 text-center text-sm text-slate-500 dark:border-slate-700">
              <span><LockKeyhole className="mx-auto mb-2" size={22} />{t("Choose a role or create one.")}</span>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">{t("Assign multiple roles to users")}</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t("A user receives the union of module access from all assigned roles.")}
            </p>
          </div>
          <Users className="text-purple-600 dark:text-purple-400" size={20} />
        </div>

        {isLoading ? (
          <p className="py-4 text-sm text-slate-500">{t("Loading users...")}</p>
        ) : activeUsers.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">{t("No active user accounts are available.")}</p>
        ) : (
          <div className="space-y-3">
            {activeUsers.map((user) => {
              const userId = String(user._id);
              const currentRoleIds = assignmentDrafts[userId] || [];
              return (
                <div key={userId} className="grid gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800 lg:grid-cols-[minmax(180px,0.7fr)_minmax(0,2fr)_auto] lg:items-center">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                    {user.role === "ADMIN" && (
                      <p className="mt-1 text-[11px] font-semibold text-purple-600">{t("System administrator · full access")}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {roles.length === 0 ? (
                      <span className="text-xs text-slate-500">{t("Create a custom role to assign access.")}</span>
                    ) : roles.map((role) => (
                      <label key={role._id} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-slate-800">
                        <input
                          type="checkbox"
                          checked={currentRoleIds.includes(String(role._id))}
                          onChange={() => toggleUserRole(userId, String(role._id))}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                        />
                        {role.name}
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => saveUserRoles(userId)}
                    disabled={savingUserId === userId}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    {t(savingUserId === userId ? "Saving..." : "Save roles")}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
