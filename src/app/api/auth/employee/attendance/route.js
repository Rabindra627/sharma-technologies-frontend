import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getEmployeeSelfServiceContext } from "@/lib/employeeSelfService";
import AttendanceRecord from "@/models/AttendanceRecord";

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

function getMonthRange(month) {
  if (!MONTH_PATTERN.test(month)) return null;

  const [year, monthNumber] = month.split("-").map(Number);
  if (year < 1900 || year > 9999) return null;
  const lastDay = new Date(Date.UTC(year, monthNumber, 0))
    .toISOString()
    .slice(0, 10);
  return { start: `${month}-01`, end: lastDay };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") || new Date().toISOString().slice(0, 7);
    const range = getMonthRange(month);
    if (!range) {
      return NextResponse.json(
        { success: false, error: "Choose a valid attendance month." },
        { status: 400 }
      );
    }

    await connectDB();
    const result = await getEmployeeSelfServiceContext(request);
    if (result.response) return result.response;

    const records = await AttendanceRecord.find({
      organizationId: result.organization._id,
      employeeId: result.employee._id,
      date: { $gte: range.start, $lte: range.end },
    })
      .select("date status checkIn checkOut source")
      .sort({ date: -1 })
      .limit(31)
      .lean();

    return NextResponse.json(
      { success: true, data: records },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load employee attendance history:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load your attendance history." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
