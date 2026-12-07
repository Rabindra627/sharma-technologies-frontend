import mongoose from "mongoose";

const DashboardModuleSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      match: /^[a-z][a-z0-9-]*$/,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    sortOrder: {
      type: Number,
      required: true,
      default: 100,
    },
    navigation: {
      label: { type: String, required: true, trim: true, maxlength: 100 },
      icon: { type: String, required: true, trim: true, maxlength: 40 },
      sortOrder: { type: Number, required: true, default: 100 },
      items: {
        type: [
          new mongoose.Schema(
            {
              label: { type: String, required: true, trim: true, maxlength: 100 },
              href: {
                type: String,
                required: true,
                match: /^\/dashboard(?:\/[a-zA-Z0-9_-]+)*$/,
              },
            },
            { _id: false }
          ),
        ],
        default: [],
      },
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true, versionKey: false, collection: "dashboard_modules" }
);

export default mongoose.models.DashboardModule ||
  mongoose.model("DashboardModule", DashboardModuleSchema);
