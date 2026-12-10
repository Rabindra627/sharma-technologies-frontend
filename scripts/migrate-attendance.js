if (process.loadEnvFile) {
  process.loadEnvFile(".env.local");
}

const [{ default: mongoose }, { connectDB }, { default: AttendanceEvent }, { default: AttendancePolicy }, {
  default: AttendanceQrSession,
}, { default: AttendanceRecord }, { default: Employee }] =
  await Promise.all([
    import("mongoose"),
    import("../src/lib/mongodb.js"),
    import("../src/models/AttendanceEvent.js"),
    import("../src/models/AttendancePolicy.js"),
    import("../src/models/AttendanceQrSession.js"),
    import("../src/models/AttendanceRecord.js"),
    import("../src/models/Employee.js"),
  ]);

await connectDB();

const employees = await Employee.find({
  $or: [{ userId: null }, { userId: { $exists: false } }],
})
  .select("_id email")
  .lean();
const users = await mongoose.connection.collection("users").find({
  email: { $in: employees.map((employee) => employee.email) },
}, { projection: { _id: 1, email: 1 } }).toArray();
const userByEmail = new Map(users.map((user) => [user.email, user._id]));
const operations = employees
  .filter((employee) => userByEmail.has(employee.email))
  .map((employee) => ({
    updateOne: {
      filter: { _id: employee._id },
      update: { $set: { userId: userByEmail.get(employee.email) } },
    },
  }));

if (operations.length) {
  await Employee.bulkWrite(operations);
}

await AttendancePolicy.createIndexes();
await AttendanceQrSession.createIndexes();
await AttendanceEvent.createIndexes();
await AttendanceRecord.createIndexes();
await Employee.createIndexes();

console.log(
  `Attendance migration complete. Linked ${operations.length} employee account(s).`
);
process.exit(0);
