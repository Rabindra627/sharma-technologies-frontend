import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { getDashboardAccessFromToken } from "@/lib/dashboardModuleAuth";
import {
  attendanceDateAndTime,
  distanceMeters,
  getAttendancePolicy,
  getEmployeeForUser,
  getRequestIp,
  hashAttendanceValue,
  ipMatchesRange,
  verifyAttendanceQr,
} from "@/lib/attendance";
import AttendanceEvent from "@/models/AttendanceEvent";
import AttendanceRecord from "@/models/AttendanceRecord";

function denyResponse(error, status = 403) {
  return NextResponse.json({ success: false, error }, { status });
}

async function logDenied({
  employeeId,
  qrSessionId,
  type,
  reason,
  ipHash,
  deviceHash,
  location,
}) {
  await AttendanceEvent.create({
    employeeId,
    qrSessionId,
    type,
    outcome: "denied",
    reason,
    ipHash,
    deviceHash,
    location,
  });
}

export async function POST(request) {
  try {
    const access = await getDashboardAccessFromToken(
      request.cookies.get("token")?.value
    );
    if (access.error) {
      return denyResponse("Sign in before recording attendance.", 401);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return denyResponse("Request body must be valid JSON.", 400);
    }
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      typeof body.token !== "string" ||
      typeof body.deviceId !== "string" ||
      body.deviceId.length < 16 ||
      body.deviceId.length > 128
    ) {
      return denyResponse("A valid QR token and device identifier are required.", 400);
    }

    await connectDB();
    const employee = await getEmployeeForUser(access.user);
    if (!employee || employee.status !== "active") {
      return denyResponse("Your account is not linked to an active employee.", 403);
    }

    const policy = await getAttendancePolicy();
    const now = new Date();
    const ip = getRequestIp(request);
    const ipHash = hashAttendanceValue(ip);
    const deviceHash = hashAttendanceValue(
      `${body.deviceId}:${request.headers.get("user-agent") || "unknown"}`
    );
    const location =
      Number.isFinite(body.latitude) && Number.isFinite(body.longitude)
        ? {
            latitude: body.latitude,
            longitude: body.longitude,
            accuracyMeters: Number.isFinite(body.accuracyMeters)
              ? body.accuracyMeters
              : null,
          }
        : {};

    const verified = await verifyAttendanceQr(body.token);
    if (!verified) {
      await logDenied({
        employeeId: employee._id,
        type: "check-in",
        reason: "QR token is invalid or expired",
        ipHash,
        deviceHash,
        location,
      });
      return denyResponse("This QR code is invalid or has expired.", 409);
    }

    if (
      policy.ipRestrictionEnabled &&
      (!policy.allowedIpRanges.length ||
        !policy.allowedIpRanges.some((range) => ipMatchesRange(ip, range)))
    ) {
      await logDenied({
        employeeId: employee._id,
        qrSessionId: verified.session._id,
        type: "check-in",
        reason: "IP address is not allowed",
        ipHash,
        deviceHash,
        location,
      });
      return denyResponse("Attendance is not allowed from this network.");
    }

    if (
      policy.locationRequired &&
      (!Number.isFinite(location.latitude) ||
        !Number.isFinite(location.longitude))
    ) {
      await logDenied({
        employeeId: employee._id,
        qrSessionId: verified.session._id,
        type: "check-in",
        reason: "Location is required",
        ipHash,
        deviceHash,
        location,
      });
      return denyResponse("Location access is required for attendance.");
    }
    if (
      policy.locationRequired &&
      distanceMeters(
        {
          latitude: location.latitude,
          longitude: location.longitude,
        },
        {
          latitude: policy.officeLatitude,
          longitude: policy.officeLongitude,
        }
      ) > policy.radiusMeters
    ) {
      await logDenied({
        employeeId: employee._id,
        qrSessionId: verified.session._id,
        type: "check-in",
        reason: "Location is outside the allowed radius",
        ipHash,
        deviceHash,
        location,
      });
      return denyResponse("You are outside the allowed attendance area.");
    }

    if (
      policy.requireKnownDevice &&
      !employee.attendanceDevices.includes(deviceHash)
    ) {
      if (employee.attendanceDevices.length) {
        await logDenied({
          employeeId: employee._id,
          qrSessionId: verified.session._id,
          type: "check-in",
          reason: "Unrecognized device",
          ipHash,
          deviceHash,
          location,
        });
        return denyResponse("This device is not enrolled for attendance.");
      }
      employee.attendanceDevices.push(deviceHash);
      await employee.save();
    }

    const { date, time } = attendanceDateAndTime(policy.timeZone, now);
    let attendanceType;
    let recordId;
    const mongoSession = await mongoose.startSession();
    try {
      await mongoSession.withTransaction(async () => {
        const existing = await AttendanceRecord.findOne({
          employeeId: employee._id,
          date,
        }).session(mongoSession);
        attendanceType = existing?.checkIn ? "check-out" : "check-in";
        if (attendanceType === "check-out" && existing.checkOut) {
          throw Object.assign(new Error("Attendance is already complete."), {
            code: "ATTENDANCE_COMPLETE",
          });
        }

        const update = attendanceType === "check-in"
          ? {
              $set: {
                status: "present",
                checkIn: time,
                source: "qr",
                lastQrEventAt: now,
              },
              $setOnInsert: { employeeId: employee._id, date },
            }
          : {
              $set: {
                checkOut: time,
                source: "qr",
                lastQrEventAt: now,
              },
            };
        const record = await AttendanceRecord.findOneAndUpdate(
          { employeeId: employee._id, date },
          update,
          {
            upsert: true,
            new: true,
            runValidators: true,
            session: mongoSession,
          }
        );
        recordId = record._id;

        await AttendanceEvent.create(
          [
            {
              employeeId: employee._id,
              attendanceRecordId: recordId,
              qrSessionId: verified.session._id,
              type: attendanceType,
              outcome: "accepted",
              occurredAt: now,
              ipHash,
              deviceHash,
              location,
            },
          ],
          { session: mongoSession }
        );
      });
    } catch (error) {
      if (error?.code === "ATTENDANCE_COMPLETE") {
        return denyResponse("Attendance is already complete for today.", 409);
      }
      if (error?.code === 11000) {
        return denyResponse("This QR code has already been used.", 409);
      }
      throw error;
    } finally {
      await mongoSession.endSession();
    }

    return NextResponse.json({
      success: true,
      data: {
        type: attendanceType,
        date,
        time,
        attendanceRecordId: recordId,
      },
      message:
        attendanceType === "check-in"
          ? "Check-in recorded."
          : "Check-out recorded.",
    });
  } catch (error) {
    console.error("Failed to record QR attendance:", error);
    return NextResponse.json(
      { success: false, error: "Failed to record attendance." },
      { status: 500 }
    );
  }
}
