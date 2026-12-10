import mongoose from "mongoose";

const AccountTypeSchema = new mongoose.Schema(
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
    dashboardRoleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Role",
      required: true,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true, versionKey: false, collection: "account_types" }
);

export default mongoose.models.AccountType ||
  mongoose.model("AccountType", AccountTypeSchema);
