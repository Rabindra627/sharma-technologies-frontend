import Organization from "@/models/Organization";
import User from "@/models/User";

export function normalizeOrganizationName(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function organizationSlug(value) {
  return normalizeOrganizationName(value)
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

export async function ensureOrganization(name, ownerUserId = null) {
  const normalizedName = normalizeOrganizationName(name);
  const slug = organizationSlug(normalizedName);
  if (!normalizedName || !slug) {
    throw new Error("A company name is required.");
  }

  return Organization.findOneAndUpdate(
    { slug },
    {
      $setOnInsert: {
        name: normalizedName,
        slug,
        ownerUserId,
        active: true,
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );
}

export async function getUserOrganization(user) {
  if (user.organizationId) {
    const organization = await Organization.findOne({
      _id: user.organizationId,
      active: { $ne: false },
    }).lean();
    if (organization) return organization;
  }

  const organization = await ensureOrganization(
    user.organization || "Sharma Technologies",
    user._id
  );
  await User.findByIdAndUpdate(user._id, {
    $set: {
      organizationId: organization._id,
      organization: organization.name,
    },
  });
  user.organizationId = organization._id;
  user.organization = organization.name;
  return organization;
}
