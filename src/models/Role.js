import mongoose from "mongoose";

const RoleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    key: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 10_000,
      default: "",
    },
    modules: {
      type: [{ type: String, trim: true, lowercase: true }],
      default: [],
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true, versionKey: false, collection: "roles" }
);

export default mongoose.models.Role || mongoose.model("Role", RoleSchema);
