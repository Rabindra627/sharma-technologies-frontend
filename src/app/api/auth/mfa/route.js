import { getDashboardAdminUser } from "@/lib/dashboardAdminAuth";
import { getSystemSettings } from "@/lib/systemSettings";
import {
  createOtpAuthUri,
  createTotpSecret,
  decryptMfaSecret,
  encryptMfaSecret,
  MfaConfigurationError,
  verifyTotp,
} from "@/lib/totp";
import User from "@/models/User";

async function getMfaUser(request) {
  const result = await getDashboardAdminUser(request);
  if (result.response) return result;

  const user = await User.findById(result.user._id).select(
    "name email role active mfaEnabled +mfaSecretEncrypted +mfaPendingSecretEncrypted +mfaPendingExpiresAt"
  );
  if (!user || user.active === false) {
    return {
      response: Response.json({ error: "Admin account not found" }, { status: 404 }),
    };
  }
  return { user };
}

export async function GET(request) {
  try {
    const result = await getMfaUser(request);
    if (result.response) return result.response;

    return Response.json(
      { enabled: result.user.mfaEnabled === true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("MFA status load error:", error);
    return Response.json({ error: "Unable to load MFA status" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const result = await getMfaUser(request);
    if (result.response) return result.response;
    if (result.user.mfaEnabled) {
      return Response.json(
        { error: "Disable MFA before setting up a new authenticator." },
        { status: 409 }
      );
    }

    const secret = createTotpSecret();
    result.user.mfaPendingSecretEncrypted = encryptMfaSecret(secret);
    result.user.mfaPendingExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await result.user.save();

    return Response.json(
      {
        secret,
        otpauthUrl: createOtpAuthUri(secret, result.user.email),
        expiresInMinutes: 10,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof MfaConfigurationError) {
      return Response.json({ error: error.message }, { status: 503 });
    }
    console.error("MFA enrollment start error:", error);
    return Response.json(
      { error: "Unable to start MFA enrollment" },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body" }, { status: 400 });
  }
  if (!body || typeof body.code !== "string") {
    return Response.json({ error: "Enter the 6-digit authenticator code." }, { status: 400 });
  }

  try {
    const result = await getMfaUser(request);
    if (result.response) return result.response;

    const user = result.user;
    if (
      !user.mfaPendingSecretEncrypted ||
      !user.mfaPendingExpiresAt ||
      user.mfaPendingExpiresAt.getTime() <= Date.now()
    ) {
      return Response.json(
        { error: "Enrollment expired. Start setup again." },
        { status: 409 }
      );
    }

    const secret = decryptMfaSecret(user.mfaPendingSecretEncrypted);
    if (!verifyTotp(secret, body.code)) {
      return Response.json(
        { error: "That authenticator code is invalid. Try the current code." },
        { status: 400 }
      );
    }

    user.mfaSecretEncrypted = user.mfaPendingSecretEncrypted;
    user.mfaPendingSecretEncrypted = undefined;
    user.mfaPendingExpiresAt = undefined;
    user.mfaEnabled = true;
    await user.save();

    return Response.json({ enabled: true });
  } catch (error) {
    if (error instanceof MfaConfigurationError) {
      return Response.json({ error: error.message }, { status: 503 });
    }
    console.error("MFA enrollment verification error:", error);
    return Response.json(
      { error: "Unable to verify MFA enrollment" },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const result = await getMfaUser(request);
    if (result.response) return result.response;

    const settings = await getSystemSettings();
    if (settings.twoFactorEnforced) {
      return Response.json(
        { error: "MFA is enforced by your administrator and cannot be disabled." },
        { status: 409 }
      );
    }

    result.user.mfaEnabled = false;
    result.user.mfaSecretEncrypted = undefined;
    result.user.mfaPendingSecretEncrypted = undefined;
    result.user.mfaPendingExpiresAt = undefined;
    await result.user.save();

    return Response.json({ enabled: false });
  } catch (error) {
    console.error("MFA disable error:", error);
    return Response.json({ error: "Unable to disable MFA" }, { status: 500 });
  }
}
