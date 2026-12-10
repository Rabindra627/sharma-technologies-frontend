import {
  BlogImageValidationError,
  MAX_BLOG_IMAGE_BYTES,
  uploadBlogImage,
} from "@/lib/blogImageUpload";
import {
  getRichTextText,
  getRichTextTextLength,
  sanitizeRichText,
} from "@/lib/richText";
import { getDashboardAccessFromToken } from "@/lib/dashboardModuleAuth";
import User from "@/models/User";
import Employee from "@/models/Employee";
import { ensureOrganization } from "@/lib/organizations";

const MAX_PROFILE_UPLOAD_REQUEST_BYTES = MAX_BLOG_IMAGE_BYTES + 512 * 1024;
const notificationKeys = [
  "securityAlerts",
  "pipelineUpdates",
  "weeklyDigest",
];

function serializeProfile(user) {
  const [firstName = "", ...lastNameParts] = (user.name || "").trim().split(/\s+/);
  const notifications = user.preferences?.notifications || {};

  return {
    firstName,
    lastName: lastNameParts.join(" "),
    email: user.email,
    phone: user.phone || "",
    role: user.role === "ADMIN" ? "Administrator" : user.role,
    organization: user.organization || "",
    organizationId: user.organizationId || null,
    location: user.location || "",
    latitude: Number.isFinite(user.latitude) ? user.latitude : null,
    longitude: Number.isFinite(user.longitude) ? user.longitude : null,
    locationAccuracy: Number.isFinite(user.locationAccuracy)
      ? user.locationAccuracy
      : null,
    bio: user.bio || "",
    avatarUrl: user.avatarUrl || "",
    notifications: {
      securityAlerts: notifications.securityAlerts ?? true,
      pipelineUpdates: notifications.pipelineUpdates ?? true,
      weeklyDigest: notifications.weeklyDigest ?? true,
    },
  };
}

async function getAuthenticatedUser(request) {
  const access = await getDashboardAccessFromToken(
    request.cookies.get("token")?.value
  );
  if (access.error) {
    return {
      response: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const user = await User.findById(access.user._id).select(
    "name email phone role active avatarUrl organization organizationId location latitude longitude locationAccuracy bio preferences"
  );

  if (!user || user.active === false) {
    return {
      response: Response.json({ error: "Profile not found" }, { status: 404 }),
    };
  }

  return { user };
}

export async function GET(request) {
  try {
    const result = await getAuthenticatedUser(request);
    if (result.response) return result.response;

    return Response.json(
      { profile: serializeProfile(result.user) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Profile load error:", error);
    return Response.json({ error: "Unable to load profile" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const result = await getAuthenticatedUser(request);
    if (result.response) return result.response;

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_PROFILE_UPLOAD_REQUEST_BYTES) {
      return Response.json(
        { error: "Choose an image no larger than 5 MB." },
        { status: 413 }
      );
    }

    const contentType = request.headers.get("content-type")?.toLowerCase() || "";
    if (!contentType.includes("multipart/form-data")) {
      return Response.json(
        { error: "Submit the profile picture as multipart form data." },
        { status: 415 }
      );
    }

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json(
        { error: "Submit a valid profile picture." },
        { status: 400 }
      );
    }

    const avatarUrl = await uploadBlogImage(formData.get("avatar"), "profiles");
    const updatedUser = await User.findByIdAndUpdate(
      result.user._id,
      { avatarUrl },
      { returnDocument: "after", runValidators: true }
    );

    if (!updatedUser) {
      return Response.json({ error: "Profile not found" }, { status: 404 });
    }

    return Response.json(
      { profile: serializeProfile(updatedUser) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof BlogImageValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Profile picture upload error:", error);
    return Response.json(
      { error: "Unable to upload profile picture" },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  const result = await getAuthenticatedUser(request).catch((error) => {
    console.error("Profile authorization error:", error);
    return {
      response: Response.json(
        { error: "Unable to authorize profile update" },
        { status: 500 }
      ),
    };
  });
  if (result.response) return result.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Invalid profile data" }, { status: 400 });
  }

  const updates = {};
  const profileKeys = [
    "firstName",
    "lastName",
    "email",
    "phone",
    "organization",
    "location",
    "bio",
    "latitude",
    "longitude",
    "locationAccuracy",
  ];
  const hasProfileFields = profileKeys.some((key) =>
    Object.prototype.hasOwnProperty.call(body, key)
  );

  if (hasProfileFields) {
    const textFields = [
      "firstName",
      "lastName",
      "email",
      "phone",
      "organization",
      "location",
      "bio",
    ];
    if (textFields.some((key) => key in body && typeof body[key] !== "string")) {
      return Response.json({ error: "Profile fields must be text" }, { status: 400 });
    }

    const firstName = (body.firstName ?? "").trim();
    const lastName = (body.lastName ?? "").trim();
    const email = (body.email ?? "").trim().toLowerCase();
    if (!firstName || !lastName) {
      return Response.json(
        { error: "First name and last name are required" },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: "Enter a valid email address" }, { status: 400 });
    }
    const rawBio = (body.bio ?? "").trim();
    if (rawBio.length > 50_000 || getRichTextTextLength(rawBio) > 500) {
      return Response.json(
        { error: "One or more profile fields exceed the allowed length" },
        { status: 400 }
      );
    }
    const sanitizedBio = sanitizeRichText(rawBio);
    if (sanitizedBio.length > 50_000) {
      return Response.json(
        { error: "Profile bio formatting is too large" },
        { status: 400 }
      );
    }
    if (
      firstName.length > 80 ||
      lastName.length > 120 ||
      email.length > 254 ||
      (body.phone ?? "").trim().length > 30 ||
      (body.organization ?? "").trim().length > 160 ||
      (body.location ?? "").trim().length > 120
    ) {
      return Response.json(
        { error: "One or more profile fields exceed the allowed length" },
        { status: 400 }
      );
    }

    updates.name = `${firstName} ${lastName}`;
    updates.email = email;
    updates.phone = (body.phone ?? "").trim();
    const organizationName = (body.organization ?? "").trim();
    updates.organization = organizationName;
    if (organizationName) {
      const organization = await ensureOrganization(
        organizationName,
        result.user._id
      );
      if (
        String(result.user.organizationId || "") !== String(organization._id) &&
        (await Employee.exists({ userId: result.user._id }))
      ) {
        return Response.json(
          {
            error: "An employee account cannot be moved to another company.",
          },
          { status: 409 }
        );
      }
      updates.organizationId = organization._id;
    } else if (await Employee.exists({ userId: result.user._id })) {
      return Response.json(
        { error: "An employee account must remain assigned to a company." },
        { status: 409 }
      );
    }
    updates.location = (body.location ?? "").trim();
    updates.bio = getRichTextText(rawBio).trim() ? sanitizedBio : "";

    const hasLatitude = Object.prototype.hasOwnProperty.call(body, "latitude");
    const hasLongitude = Object.prototype.hasOwnProperty.call(body, "longitude");
    if (hasLatitude !== hasLongitude) {
      return Response.json(
        { error: "Latitude and longitude must be provided together" },
        { status: 400 }
      );
    }

    if (hasLatitude) {
      const coordinatesCleared =
        body.latitude === null && body.longitude === null;
      const validCoordinates =
        typeof body.latitude === "number" &&
        Number.isFinite(body.latitude) &&
        body.latitude >= -90 &&
        body.latitude <= 90 &&
        typeof body.longitude === "number" &&
        Number.isFinite(body.longitude) &&
        body.longitude >= -180 &&
        body.longitude <= 180;

      if (!coordinatesCleared && !validCoordinates) {
        return Response.json(
          { error: "Enter valid latitude and longitude coordinates" },
          { status: 400 }
        );
      }

      updates.latitude = coordinatesCleared ? null : body.latitude;
      updates.longitude = coordinatesCleared ? null : body.longitude;
    }

    if (Object.prototype.hasOwnProperty.call(body, "locationAccuracy")) {
      if (
        body.locationAccuracy !== null &&
        (typeof body.locationAccuracy !== "number" ||
          !Number.isFinite(body.locationAccuracy) ||
          body.locationAccuracy < 0)
      ) {
        return Response.json(
          { error: "Location accuracy must be a non-negative number" },
          { status: 400 }
        );
      }
      if (
        body.locationAccuracy !== null &&
        (!hasLatitude || updates.latitude === null || updates.longitude === null)
      ) {
        return Response.json(
          { error: "Location accuracy requires valid coordinates" },
          { status: 400 }
        );
      }
      updates.locationAccuracy = body.locationAccuracy;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "notifications")) {
    const notifications = body.notifications;
    if (
      !notifications ||
      typeof notifications !== "object" ||
      Array.isArray(notifications) ||
      Object.keys(notifications).length === 0 ||
      Object.keys(notifications).some((key) => !notificationKeys.includes(key)) ||
      notificationKeys.some(
        (key) =>
          key in notifications && typeof notifications[key] !== "boolean"
      )
    ) {
      return Response.json(
        { error: "Notification preferences must be boolean values" },
        { status: 400 }
      );
    }

    const existing = result.user.preferences?.notifications || {};
    const nextNotifications = {};
    for (const key of notificationKeys) {
      nextNotifications[key] =
        notifications[key] ?? existing[key] ?? true;
    }
    updates["preferences.notifications"] = nextNotifications;
  }

  if (Object.keys(updates).length === 0) {
    return Response.json({ error: "No profile fields provided" }, { status: 400 });
  }

  try {
    const updatedUser = await User.findByIdAndUpdate(result.user._id, updates, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!updatedUser) {
      return Response.json({ error: "Profile not found" }, { status: 404 });
    }

    return Response.json(
      { profile: serializeProfile(updatedUser) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error.code === 11000) {
      return Response.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }
    console.error("Profile update error:", error);
    return Response.json({ error: "Unable to update profile" }, { status: 500 });
  }
}
