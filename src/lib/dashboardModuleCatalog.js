import { connectDB } from "@/lib/mongodb";
import { DASHBOARD_MODULES } from "@/lib/dashboardModules";
import { ensureDashboardAccessMigration } from "@/lib/dashboardAccessMigration";
import DashboardModule from "@/models/DashboardModule";

let initialization;

async function initializeDashboardModules() {
  const operations = DASHBOARD_MODULES.map((module) => ({
    updateOne: {
      filter: { id: module.id },
      update: { $setOnInsert: { ...module, active: true } },
      upsert: true,
    },
  }));

  try {
    await DashboardModule.bulkWrite(operations);
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const initializedCount = await DashboardModule.countDocuments({
      id: { $in: DASHBOARD_MODULES.map((module) => module.id) },
    });
    if (initializedCount !== DASHBOARD_MODULES.length) throw error;
  }

  await DashboardModule.updateOne(
    { id: "employee-management" },
    {
      $addToSet: {
        "navigation.items": {
          label: "Departments",
          href: "/dashboard/departments",
        },
      },
    }
  );
}

export async function getActiveDashboardModules() {
  await ensureDashboardAccessMigration();
  if (!initialization) {
    initialization = initializeDashboardModules().catch((error) => {
      initialization = null;
      throw error;
    });
  }
  await initialization;
  return DashboardModule.find({ active: { $ne: false } })
    .sort({ sortOrder: 1, label: 1 })
    .lean();
}
