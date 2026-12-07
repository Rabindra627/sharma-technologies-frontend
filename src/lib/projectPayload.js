import mongoose from "mongoose";

export function validateProjectPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { data: null, error: "A project payload is required." };
  }

  const projectName = typeof body.projectName === "string" ? body.projectName.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const initialStatus = typeof body.initialStatus === "string" ? body.initialStatus.trim() : "";
  const clientPartner = typeof body.clientPartner === "string" ? body.clientPartner.trim() : "";
  const projectType = body.projectType || "client-facing";
  const teamName = typeof body.teamName === "string" ? body.teamName.trim() : "";
  const managerUserId = body.managerUserId || null;
  const assignedUserIds = body.assignedUserIds ?? [];
  const rawBudget = body.budgetAllocation;
  const budgetAllocation = typeof rawBudget === "number" ? rawBudget : Number(rawBudget);

  if (
    !projectName ||
    !category ||
    !initialStatus ||
    (projectType === "client-facing" && !clientPartner)
  ) {
    return { data: null, error: "Project name, category, status, and client partner are required." };
  }
  if (!["internal", "client-facing"].includes(projectType)) {
    return { data: null, error: "Choose a valid project type." };
  }
  if (teamName.length > 120) {
    return { data: null, error: "Team name cannot exceed 120 characters." };
  }
  if (
    managerUserId !== null &&
    (typeof managerUserId !== "string" || !mongoose.isValidObjectId(managerUserId))
  ) {
    return { data: null, error: "Choose a valid project manager." };
  }
  if (
    !Array.isArray(assignedUserIds) ||
    assignedUserIds.some(
      (userId) => typeof userId !== "string" || !mongoose.isValidObjectId(userId)
    )
  ) {
    return { data: null, error: "Choose valid project team members." };
  }

  if (
    rawBudget === undefined ||
    rawBudget === null ||
    rawBudget === "" ||
    !Number.isFinite(budgetAllocation) ||
    budgetAllocation < 0
  ) {
    return { data: null, error: "Budget allocation must be a non-negative number." };
  }

  return {
    data: {
      projectName,
      category,
      initialStatus,
      clientPartner: projectType === "internal" ? "" : clientPartner,
      projectType,
      teamName,
      managerUserId,
      assignedUserIds: [...new Set(assignedUserIds)],
      budgetAllocation,
    },
    error: null,
  };
}
