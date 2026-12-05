export function validateProjectPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { data: null, error: "A project payload is required." };
  }

  const projectName = typeof body.projectName === "string" ? body.projectName.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const initialStatus = typeof body.initialStatus === "string" ? body.initialStatus.trim() : "";
  const clientPartner = typeof body.clientPartner === "string" ? body.clientPartner.trim() : "";
  const rawBudget = body.budgetAllocation;
  const budgetAllocation = typeof rawBudget === "number" ? rawBudget : Number(rawBudget);

  if (!projectName || !category || !initialStatus || !clientPartner) {
    return { data: null, error: "Project name, category, status, and client partner are required." };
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
    data: { projectName, category, initialStatus, clientPartner, budgetAllocation },
    error: null,
  };
}
