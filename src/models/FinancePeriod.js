import mongoose from "mongoose";

const FinancePeriodSchema = new mongoose.Schema(
  {
    country: { type: String, enum: ["NP", "IN"], required: true },
    period: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    closedAt: { type: Date, default: Date.now },
    closedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false, collection: "finance_periods" }
);

FinancePeriodSchema.index({ country: 1, period: 1 }, { unique: true });

export default mongoose.models.FinancePeriod ||
  mongoose.model("FinancePeriod", FinancePeriodSchema);
