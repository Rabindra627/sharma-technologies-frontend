import mongoose from "mongoose";

const JournalLineSchema = new mongoose.Schema(
  {
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FinanceAccount",
      required: true,
    },
    accountCode: { type: String, required: true },
    accountName: { type: String, required: true },
    category: {
      type: String,
      enum: ["asset", "liability", "equity", "revenue", "expense"],
      required: true,
    },
    debit: { type: Number, min: 0, default: 0 },
    credit: { type: Number, min: 0, default: 0 },
    department: { type: String, trim: true, maxlength: 100, default: "" },
    project: { type: String, trim: true, maxlength: 120, default: "" },
  },
  { _id: false }
);

const FinanceJournalEntrySchema = new mongoose.Schema(
  {
    reference: { type: String, trim: true, maxlength: 80, default: "" },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    country: { type: String, enum: ["NP", "IN"], required: true },
    currency: { type: String, enum: ["NPR", "INR"], required: true },
    entryDate: { type: Date, required: true },
    period: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    status: { type: String, enum: ["draft", "posted"], default: "draft" },
    lines: {
      type: [JournalLineSchema],
      validate: [(lines) => lines.length >= 2, "A journal needs at least two lines."],
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    postedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false, collection: "finance_journal_entries" }
);

FinanceJournalEntrySchema.index({ country: 1, period: 1, status: 1 });

export default mongoose.models.FinanceJournalEntry ||
  mongoose.model("FinanceJournalEntry", FinanceJournalEntrySchema);
