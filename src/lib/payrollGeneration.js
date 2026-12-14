import AttendancePolicy from "@/models/AttendancePolicy";
import AttendanceRecord from "@/models/AttendanceRecord";
import Employee from "@/models/Employee";
import EmployeeCompensation from "@/models/EmployeeCompensation";
import PayrollRecord from "@/models/PayrollRecord";
import {
  calculateProratedPay,
  countScheduledDays,
  sumPayableDays,
} from "@/lib/payrollCalculations.mjs";

function getLocalDateParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );
  return {
    year: Number(values.year),
    month: values.month,
    day: Number(values.day),
    date: `${values.year}-${values.month}-${values.day}`,
  };
}

export async function generatePayrollForOrganization(organizationId, now = new Date()) {
  const policy = await AttendancePolicy.findOne({ organizationId })
    .select("timeZone")
    .lean();
  const timeZone = policy?.timeZone || "UTC";
  const { year, month, day, date } = getLocalDateParts(now, timeZone);
  if (day < 21) {
    return { due: false, period: `${year}-${month}`, created: 0, updated: 0, skipped: 0, missingCompensation: 0 };
  }

  const period = `${year}-${month}`;
  const periodStart = `${period}-01`;
  const employees = await Employee.find({
    organizationId,
    status: { $in: ["active", "on-leave"] },
  })
    .select("_id")
    .lean();
  if (!employees.length) {
    return { due: true, period, created: 0, updated: 0, skipped: 0, missingCompensation: 0 };
  }

  const employeeIds = employees.map((employee) => employee._id);
  const [compensations, attendance, existingPayroll] = await Promise.all([
    EmployeeCompensation.find({
      organizationId,
      employeeId: { $in: employeeIds },
      effectiveFrom: { $lte: period },
    })
      .sort({ employeeId: 1, effectiveFrom: -1 })
      .select("employeeId monthlySalary currency effectiveFrom")
      .lean(),
    AttendanceRecord.find({
      organizationId,
      employeeId: { $in: employeeIds },
      date: { $gte: periodStart, $lte: date },
    })
      .select("employeeId date status")
      .lean(),
    PayrollRecord.find({ organizationId, payPeriod: period })
      .select("employeeId source status")
      .lean(),
  ]);

  const compensationByEmployee = new Map();
  for (const compensation of compensations) {
    const employeeId = String(compensation.employeeId);
    if (!compensationByEmployee.has(employeeId)) {
      compensationByEmployee.set(employeeId, compensation);
    }
  }

  const attendanceByEmployee = new Map();
  for (const record of attendance) {
    const employeeId = String(record.employeeId);
    const records = attendanceByEmployee.get(employeeId) || [];
    records.push(record);
    attendanceByEmployee.set(employeeId, records);
  }

  const payrollByEmployee = new Map(
    existingPayroll.map((record) => [String(record.employeeId), record])
  );
  const scheduledDays = countScheduledDays(year, Number(month));
  const result = {
    due: true,
    period,
    created: 0,
    updated: 0,
    skipped: 0,
    missingCompensation: 0,
  };

  for (let offset = 0; offset < employees.length; offset += 20) {
    const batch = employees.slice(offset, offset + 20);
    const outcomes = await Promise.all(
      batch.map(async (employee) => {
        const employeeId = String(employee._id);
        const compensation = compensationByEmployee.get(employeeId);
        if (!compensation) return "missingCompensation";

        const existing = payrollByEmployee.get(employeeId);
        if (
          existing &&
          (existing.source !== "attendance" || existing.status !== "draft")
        ) {
          return "skipped";
        }

        const payableDays = sumPayableDays(
          attendanceByEmployee.get(employeeId) || []
        );
        const grossAmount = calculateProratedPay(
          compensation.monthlySalary,
          payableDays,
          scheduledDays
        );
        const values = {
          grossAmount,
          deductions: 0,
          netAmount: grossAmount,
          currency: compensation.currency || "USD",
          source: "attendance",
          attendanceSummary: {
            monthlyBaseSalary: compensation.monthlySalary,
            scheduledDays,
            payableDays,
            calculatedThrough: date,
          },
        };

        if (existing) {
          const update = await PayrollRecord.updateOne(
            {
              _id: existing._id,
              organizationId,
              source: "attendance",
              status: "draft",
            },
            { $set: values }
          );
          return update.matchedCount ? "updated" : "skipped";
        }

        try {
          await PayrollRecord.create({
            organizationId,
            employeeId: employee._id,
            payPeriod: period,
            ...values,
          });
          return "created";
        } catch (error) {
          if (error?.code !== 11000) throw error;
          return "skipped";
        }
      })
    );
    for (const outcome of outcomes) result[outcome] += 1;
  }

  return result;
}
