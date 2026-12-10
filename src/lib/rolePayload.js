import { getActiveDashboardModules } from "@/lib/dashboardModuleCatalog";
import { getRichTextTextLength, sanitizeRichText } from "@/lib/richText";

export async function validateRolePayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Role details are required." };
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const rawDescription =
    typeof body.description === "string" ? body.description.trim() : "";
  const modules = body.modules;
  if (name.length < 2 || name.length > 80) {
    return { error: "Role name must be between 2 and 80 characters." };
  }
  if (["admin", "administrator", "user"].includes(name.toLowerCase())) {
    return { error: "That role name is reserved." };
  }
  if (rawDescription.length > 10_000) {
    return { error: "Responsibility description formatting is too large." };
  }
  const description = sanitizeRichText(rawDescription);
  if (
    description.length > 10_000 ||
    getRichTextTextLength(description) > 500
  ) {
    return { error: "Responsibility description cannot exceed 500 characters." };
  }
  const activeModuleIds = new Set(
    (await getActiveDashboardModules()).map((module) => module.id)
  );
  if (
    !Array.isArray(modules) ||
    modules.some(
      (module) => typeof module !== "string" || !activeModuleIds.has(module)
    )
  ) {
    return { error: "Choose valid dashboard modules for this role." };
  }

  return {
    data: {
      name,
      key: name.toLowerCase(),
      description,
      modules: [...new Set(modules)],
    },
  };
}
