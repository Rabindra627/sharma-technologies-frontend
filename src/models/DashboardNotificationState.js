import mongoose from "mongoose";

const DashboardNotificationStateSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    notificationId: {
      type: String,
      required: true,
      maxlength: 256,
    },
    status: {
      type: String,
      enum: ["unread", "read", "in_progress", "completed", "not_applicable"],
      default: "unread",
      required: true,
    },
  },
  { timestamps: true, versionKey: false, collection: "dashboard_notification_states" }
);

DashboardNotificationStateSchema.index(
  { adminId: 1, notificationId: 1 },
  { unique: true }
);

export default mongoose.models.DashboardNotificationState ||
  mongoose.model("DashboardNotificationState", DashboardNotificationStateSchema);
