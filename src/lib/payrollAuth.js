export function canViewPayroll(access) {
  return (
    access.isAdmin ||
    access.user?.role === "HR" ||
    access.user?.role === "FINANCE"
  );
}

export function canManagePayrollHR(access) {
  return access.isAdmin || access.user?.role === "HR";
}

export function canManagePayrollFinance(access) {
  return access.isAdmin || access.user?.role === "FINANCE";
}

export function payrollRoleResponse() {
  return Response.json(
    { success: false, error: "You do not have permission to manage payroll." },
    { status: 403 }
  );
}
