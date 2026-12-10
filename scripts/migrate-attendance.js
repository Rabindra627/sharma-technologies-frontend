if (process.loadEnvFile) {
  process.loadEnvFile(".env.local");
}

const [
  { default: mongoose },
  { connectDB },
  { default: AttendanceEvent },
  { default: AttendancePolicy },
  { default: AttendanceQrSession },
  { default: AttendanceRecord },
  { default: Employee },
  { default: Organization },
  { default: PayrollRecord },
] = await Promise.all([
  import("mongoose"),
  import("../src/lib/mongodb.js"),
  import("../src/models/AttendanceEvent.js"),
  import("../src/models/AttendancePolicy.js"),
  import("../src/models/AttendanceQrSession.js"),
  import("../src/models/AttendanceRecord.js"),
  import("../src/models/Employee.js"),
  import("../src/models/Organization.js"),
  import("../src/models/PayrollRecord.js"),
]);

function normalizeName(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function createSlug(value) {
  return normalizeName(value)
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

await connectDB();
const db = mongoose.connection.db;
const users = db.collection("users");
const organizations = db.collection("organizations");
const employees = db.collection("employees");
const attendanceRecords = db.collection("attendance_records");
const attendanceEvents = db.collection("attendance_events");
const qrSessions = db.collection("attendance_qr_sessions");
const policies = db.collection("attendance_policies");
const payrollRecords = db.collection("payroll_records");

const userDocuments = await users.find({}).toArray();
const organizationNames = new Map();
for (const user of userDocuments) {
  const name = normalizeName(user.organization) || "Sharma Technologies";
  organizationNames.set(createSlug(name), name);
}
if (!organizationNames.size) {
  organizationNames.set("sharma-technologies", "Sharma Technologies");
}

const organizationBySlug = new Map();
for (const [slug, name] of organizationNames) {
  const owner = userDocuments.find(
    (user) => createSlug(user.organization || "Sharma Technologies") === slug
  );
  const result = await organizations.findOneAndUpdate(
    { slug },
    {
      $setOnInsert: {
        name,
        slug,
        ownerUserId: owner?._id || null,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" }
  );
  organizationBySlug.set(slug, result._id);
}

const defaultOrganizationId =
  organizationBySlug.get("sharma-technologies") ||
  organizationBySlug.values().next().value;

for (const user of userDocuments) {
  const slug = createSlug(user.organization || "Sharma Technologies");
  const organizationId =
    organizationBySlug.get(slug) || defaultOrganizationId;
  await users.updateOne(
    { _id: user._id },
    {
      $set: {
        organizationId,
        organization: organizationNames.get(slug) ||
          organizationNames.get("sharma-technologies") ||
          "Sharma Technologies",
      },
    }
  );
}

const userOrganizationById = new Map(
  userDocuments.map((user) => [
    String(user._id),
    organizationBySlug.get(
      createSlug(user.organization || "Sharma Technologies")
    ) || defaultOrganizationId,
  ])
);

const employeeDocuments = await employees.find({}).toArray();
for (const employee of employeeDocuments) {
  const organizationId =
    userOrganizationById.get(String(employee.userId)) ||
    defaultOrganizationId;
  await employees.updateOne(
    { _id: employee._id },
    { $set: { organizationId } }
  );
}

const employeeOrganizationById = new Map(
  employeeDocuments.map((employee) => [
    String(employee._id),
    userOrganizationById.get(String(employee.userId)) ||
      defaultOrganizationId,
  ])
);

const collectionsWithEmployeeOrganization = [
  attendanceRecords,
  attendanceEvents,
  payrollRecords,
];
for (const collection of collectionsWithEmployeeOrganization) {
  const documents = await collection.find({}).toArray();
  for (const document of documents) {
    await collection.updateOne(
      { _id: document._id },
      {
        $set: {
          organizationId:
            employeeOrganizationById.get(String(document.employeeId)) ||
            defaultOrganizationId,
        },
      }
    );
  }
}

const qrDocuments = await qrSessions.find({}).toArray();
for (const session of qrDocuments) {
  await qrSessions.updateOne(
    { _id: session._id },
    {
      $set: {
        organizationId:
          userOrganizationById.get(String(session.issuedBy)) ||
          defaultOrganizationId,
      },
    }
  );
}

const legacyPolicy = await policies.findOne({ _id: "global" });
if (legacyPolicy) {
  const { _id, ...policyData } = legacyPolicy;
  await policies.deleteOne({ _id });
  await policies.updateOne(
    { organizationId: defaultOrganizationId },
    {
      $set: {
        ...policyData,
        organizationId: defaultOrganizationId,
        updatedAt: new Date(),
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true }
  );
}

for (const indexName of [
  "employeeCode_1",
  "email_1",
  "employeeId_1_date_1",
  "employeeId_1_payPeriod_1",
]) {
  try {
    await employees.dropIndex(indexName);
  } catch (error) {
    if (error?.codeName !== "IndexNotFound") throw error;
  }
  try {
    await attendanceRecords.dropIndex(indexName);
  } catch (error) {
    if (error?.codeName !== "IndexNotFound") throw error;
  }
  try {
    await payrollRecords.dropIndex(indexName);
  } catch (error) {
    if (error?.codeName !== "IndexNotFound") throw error;
  }
}

try {
  await attendanceEvents.dropIndex(
    "organizationId_1_qrSessionId_1_employeeId_1"
  );
} catch (error) {
  if (error?.codeName !== "IndexNotFound") throw error;
}

await Organization.createIndexes();
await Employee.createIndexes();
await AttendanceRecord.createIndexes();
await AttendanceEvent.createIndexes();
await AttendanceQrSession.createIndexes();
await AttendancePolicy.createIndexes();
await PayrollRecord.createIndexes();

console.log(
  `Attendance migration complete. Configured ${organizationBySlug.size} company tenant(s), ${employeeDocuments.length} employee(s), and ${qrDocuments.length} QR session(s).`
);
process.exit(0);
