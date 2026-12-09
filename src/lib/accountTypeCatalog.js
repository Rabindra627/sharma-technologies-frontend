import { connectDB } from "@/lib/mongodb";
import { ensureDashboardAccessMigration } from "@/lib/dashboardAccessMigration";
import AccountType from "@/models/AccountType";
import Role from "@/models/Role";

const INITIAL_ACCOUNT_TYPES = [
  "HR",
  "Sales Executive",
  "Project Manager",
  "Finance",
  "Support Team",
];

function createKey(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function ensureInitialAccountTypes() {
  await ensureDashboardAccessMigration();
  await connectDB();

  for (const name of INITIAL_ACCOUNT_TYPES) {
    const key = createKey(name);
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let dashboardRole = await Role.findOne({
      $or: [{ key }, { name: new RegExp(`^${escapedName}$`, "i") }],
    });

    if (!dashboardRole) {
      try {
        dashboardRole = await Role.create({
          name,
          key,
          description: `Dashboard permissions for the ${name} account type.`,
          modules:
            name === "HR"
              ? ["employee-management", "payroll-attendance"]
              : name === "Finance"
                ? ["finance-management"]
              : [],
        });
      } catch (error) {
        if (error?.code !== 11000) throw error;
        dashboardRole = await Role.findOne({ key });
        if (!dashboardRole) throw error;
      }
    }

    try {
      await AccountType.updateOne(
        { key },
        {
          $setOnInsert: {
            name,
            key,
            description: "",
            dashboardRoleId: dashboardRole._id,
            active: true,
          },
        },
        { upsert: true }
      );
    } catch (error) {
      if (error?.code !== 11000 || !(await AccountType.exists({ key }))) {
        throw error;
      }
    }
  }
}

let initialization;

export async function getAccountTypeCatalog() {
  if (!initialization) {
    initialization = ensureInitialAccountTypes().catch((error) => {
      initialization = null;
      throw error;
    });
  }
  await initialization;
}

export function createAccountTypeKey(name) {
  return createKey(name);
}
