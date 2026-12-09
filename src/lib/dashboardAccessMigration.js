import { connectDB } from "@/lib/mongodb";
import AccountType from "@/models/AccountType";
import DashboardMigration from "@/models/DashboardMigration";
import DashboardModule from "@/models/DashboardModule";
import Role from "@/models/Role";

let migration;

const HR_MODULES_MIGRATION_KEY = "hr-employee-payroll-modules-v1";
const HR_MODULE_IDS = ["employee-management", "payroll-attendance"];
const FINANCE_MODULE_MIGRATION_KEY = "finance-management-role-v1";

async function backfillActiveFlags() {
  await connectDB();
  const missingActiveFlag = {
    $or: [{ active: { $exists: false } }, { active: null }],
  };

  await Promise.all([
    Role.updateMany(missingActiveFlag, { $set: { active: true } }),
    DashboardModule.updateMany(missingActiveFlag, { $set: { active: true } }),
    AccountType.updateMany(missingActiveFlag, { $set: { active: true } }),
  ]);

  const migrationApplied = await DashboardMigration.exists({
    key: HR_MODULES_MIGRATION_KEY,
  });
  if (migrationApplied) return;

  const hrRole = await Role.findOne({
    $or: [{ key: "hr" }, { name: /^HR$/i }],
  }).select("_id");
  if (!hrRole) return;

  await Role.updateOne(
    { _id: hrRole._id },
    { $addToSet: { modules: { $each: HR_MODULE_IDS } } }
  );
  try {
    await DashboardMigration.updateOne(
      { key: HR_MODULES_MIGRATION_KEY },
      { $setOnInsert: { appliedAt: new Date() } },
      { upsert: true }
    );
  } catch (error) {
    if (
      error?.code !== 11000 ||
      !(await DashboardMigration.exists({ key: HR_MODULES_MIGRATION_KEY }))
    ) {
      throw error;
    }
  }
}

async function backfillFinanceModule() {
  await connectDB();
  if (await DashboardMigration.exists({ key: FINANCE_MODULE_MIGRATION_KEY })) {
    return;
  }

  let financeRole = await Role.findOne({
    $or: [{ key: "finance" }, { name: /^Finance$/i }],
  }).select("_id");
  if (!financeRole) {
    try {
      financeRole = await Role.create({
        name: "Finance",
        key: "finance",
        description: "Dashboard permissions for Finance Management.",
        modules: ["finance-management"],
      });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      financeRole = await Role.findOne({ key: "finance" }).select("_id");
      if (!financeRole) throw error;
    }
  }

  await Role.updateOne(
    { _id: financeRole._id },
    { $addToSet: { modules: "finance-management" } }
  );
  await AccountType.updateOne(
    { key: "finance" },
    { $set: { dashboardRoleId: financeRole._id } }
  );
  try {
    await DashboardMigration.updateOne(
      { key: FINANCE_MODULE_MIGRATION_KEY },
      { $setOnInsert: { appliedAt: new Date() } },
      { upsert: true }
    );
  } catch (error) {
    if (
      error?.code !== 11000 ||
      !(await DashboardMigration.exists({ key: FINANCE_MODULE_MIGRATION_KEY }))
    ) {
      throw error;
    }
  }
}

export async function ensureDashboardAccessMigration() {
  if (!migration) {
    migration = backfillActiveFlags()
      .then(backfillFinanceModule)
      .catch((error) => {
        migration = null;
        throw error;
      });
  }
  await migration;
}
