import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import AttendancePolicy from "@/models/AttendancePolicy";
import AttendanceQrSession from "@/models/AttendanceQrSession";
import Employee from "@/models/Employee";

const QR_VERSION = 1;
const PERMANENT_QR_VERSION = 2;

function qrSecret() {
  const secret = process.env.ATTENDANCE_QR_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("ATTENDANCE_QR_SECRET or JWT_SECRET must be configured.");
  }
  return secret;
}

function sign(payload) {
  return createHmac("sha256", qrSecret()).update(payload).digest("base64url");
}

export function hashAttendanceValue(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

export async function issueAttendanceQr(
  issuedBy,
  organizationId,
  lifetimeSeconds
) {
  const now = Date.now();
  const sessionId = randomUUID();
  const expiresAt = new Date(now + lifetimeSeconds * 1000);
  const payload = [
    QR_VERSION,
    organizationId.toString(),
    sessionId,
    Math.floor(now / 1000),
    Math.floor(expiresAt.getTime() / 1000),
  ].join(".");
  const token = `${payload}.${sign(payload)}`;
  const tokenHash = hashAttendanceValue(token);

  const session = await AttendanceQrSession.create({
    sessionId,
    tokenHash,
    issuedBy,
    organizationId,
    expiresAt,
  });

  return { token, session, expiresAt };
}

export function createPermanentAttendanceQr(organizationId) {
  const payload = [PERMANENT_QR_VERSION, organizationId.toString()].join(".");
  return `${payload}.${sign(payload)}`;
}

export async function verifyAttendanceQr(token) {
  if (typeof token !== "string" || token.length > 512) return null;
  const pieces = token.split(".");

  if (
    pieces.length === 3 &&
    pieces[0] === String(PERMANENT_QR_VERSION) &&
    /^[a-f\d]{24}$/i.test(pieces[1])
  ) {
    const [version, organizationId, signature] = pieces;
    const payload = pieces.slice(0, 2).join(".");
    const expectedSignature = sign(payload);
    const supplied = Buffer.from(signature);
    const expected = Buffer.from(expectedSignature);
    if (
      supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)
    ) {
      return null;
    }

    return {
      session: null,
      organizationId,
      expiresAt: null,
      permanent: true,
    };
  }

  if (pieces.length !== 6) return null;

  const [version, organizationId, sessionId, issuedAt, expiresAt, signature] =
    pieces;
  const payload = pieces.slice(0, 5).join(".");
  const expectedSignature = sign(payload);
  const supplied = Buffer.from(signature);
  const expected = Buffer.from(expectedSignature);
  if (
    version !== String(QR_VERSION) ||
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    return null;
  }

  const issuedAtSeconds = Number(issuedAt);
  const expiresAtSeconds = Number(expiresAt);
  if (
    !Number.isSafeInteger(issuedAtSeconds) ||
    !Number.isSafeInteger(expiresAtSeconds) ||
    expiresAtSeconds <= issuedAtSeconds ||
    expiresAtSeconds * 1000 <= Date.now()
  ) {
    return null;
  }

  const session = await AttendanceQrSession.findOne({
    organizationId,
    sessionId,
    tokenHash: hashAttendanceValue(token),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!session) return null;

  return {
    session,
    organizationId,
    expiresAt: new Date(expiresAtSeconds * 1000),
  };
}

export async function getAttendancePolicy(organizationId) {
  return AttendancePolicy.findOneAndUpdate(
    { organizationId },
    { $setOnInsert: { organizationId } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  ).lean();
}

export async function getEmployeeForUser(user, organizationId, select = "") {
  const fields = ["+attendanceDevices", select].filter(Boolean).join(" ");
  let employee = await Employee.findOne({
    userId: user._id,
    organizationId,
  }).select(fields);
  if (!employee) {
    employee = await Employee.findOne({
      email: user.email,
      organizationId,
    }).select(fields);
    if (employee) {
      employee.userId = user._id;
      await employee.save();
    }
  }
  return employee;
}

export function getRequestIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const value = forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "";
  return value || "unknown";
}

function ipToBigInt(ip) {
  const version = isIP(ip);
  if (version === 4) {
    return {
      version,
      value: BigInt(
        ip
          .split(".")
          .reduce((result, octet) => (result << 8n) + BigInt(octet), 0n)
      ),
    };
  }
  if (version === 6) {
    const [head, tail] = ip.split("::");
    const headGroups = head ? head.split(":") : [];
    const tailGroups = tail ? tail.split(":") : [];
    const missingGroups = 8 - headGroups.length - tailGroups.length;
    if (missingGroups < 1) return null;
    const groups = [...headGroups, ...Array(missingGroups).fill("0"), ...tailGroups]
      .map((group) => parseInt(group, 16));
    return {
      version,
      value: groups.reduce((result, group) => (result << 16n) + BigInt(group), 0n),
    };
  }
  return null;
}

export function ipMatchesRange(ip, range) {
  const parsedIp = ipToBigInt(ip);
  const [network, prefixText] = range.split("/");
  const parsedNetwork = ipToBigInt(network);
  if (!parsedIp || !parsedNetwork || parsedIp.version !== parsedNetwork.version) {
    return false;
  }

  const prefix = prefixText === undefined
    ? parsedIp.version === 4 ? 32 : 128
    : Number(prefixText);
  const maxPrefix = parsedIp.version === 4 ? 32 : 128;
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > maxPrefix) return false;
  const hostBits = BigInt(maxPrefix - prefix);
  const mask = hostBits === BigInt(maxPrefix)
    ? 0n
    : ((1n << BigInt(maxPrefix)) - 1n) ^ ((1n << hostBits) - 1n);
  return (parsedIp.value & mask) === (parsedNetwork.value & mask);
}

export function isValidIpRange(range) {
  if (typeof range !== "string" || range.length > 64) return false;
  const [network, prefixText] = range.split("/");
  const version = isIP(network);
  if (!version || (prefixText !== undefined && !/^\d+$/.test(prefixText))) {
    return false;
  }
  const prefix = prefixText === undefined
    ? version === 4 ? 32 : 128
    : Number(prefixText);
  return prefix >= 0 && prefix <= (version === 4 ? 32 : 128);
}

export function distanceMeters(first, second) {
  const earthRadius = 6371000;
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(second.latitude - first.latitude);
  const longitudeDelta = toRadians(second.longitude - first.longitude);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(first.latitude)) *
      Math.cos(toRadians(second.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function attendanceDateAndTime(timeZone, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
}
