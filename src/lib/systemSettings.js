import { connectDB } from "@/lib/mongodb";
import SystemSettings from "@/models/SystemSettings";

export const DEFAULT_SYSTEM_SETTINGS = {
  siteName: "Sharma Technologies",
  profileBannerUrl: "",
  language: "en",
  theme: "system",
  publicRegistration: true,
  currency: "USD",
  timeZone: "Asia/Kathmandu",
  sessionTimeoutMinutes: 60,
  twoFactorEnforced: false,
  billingEmail: "",
};

export async function getSystemSettings() {
  await connectDB();
  return SystemSettings.findOneAndUpdate(
    { _id: "global" },
    { $setOnInsert: { _id: "global" } },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
  ).select("+stripeCustomerId");
}

export function serializeSystemSettings(settings) {
  return {
    siteName: settings.siteName,
    profileBannerUrl: settings.profileBannerUrl || "",
    language: settings.language || "en",
    theme: settings.theme,
    publicRegistration: settings.publicRegistration,
    currency: settings.currency,
    timeZone: settings.timeZone,
    sessionTimeoutMinutes: settings.sessionTimeoutMinutes,
    twoFactorEnforced: settings.twoFactorEnforced,
    billingEmail: settings.billingEmail,
  };
}
