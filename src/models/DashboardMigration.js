import mongoose from "mongoose";

const DashboardMigrationSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    appliedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { versionKey: false, collection: "dashboard_migrations" }
);

export default mongoose.models.DashboardMigration ||
  mongoose.model("DashboardMigration", DashboardMigrationSchema);
