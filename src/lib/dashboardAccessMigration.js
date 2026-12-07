import { connectDB } from "@/lib/mongodb";
import AccountType from "@/models/AccountType";
import DashboardModule from "@/models/DashboardModule";
import Role from "@/models/Role";

let migration;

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
}

export async function ensureDashboardAccessMigration() {
  if (!migration) {
    migration = backfillActiveFlags().catch((error) => {
      migration = null;
      throw error;
    });
  }
  await migration;
}
