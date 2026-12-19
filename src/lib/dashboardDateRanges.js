export const DASHBOARD_PERIODS = [
  "all",
  "today",
  "week",
  "month",
  "quarter",
  "year",
];

function getZonedDateParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)])
  );

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

function addCalendarDays(date, amount) {
  const next = new Date(
    Date.UTC(date.year, date.month - 1, date.day + amount)
  );
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

function addCalendarMonths(date, amount) {
  const next = new Date(Date.UTC(date.year, date.month - 1 + amount, 1));
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: 1,
  };
}

function getZonedMidnightUtc(date, timeZone) {
  const targetWallClock = Date.UTC(date.year, date.month - 1, date.day);
  let timestamp = targetWallClock;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const localDate = getZonedDateParts(new Date(timestamp), timeZone);
    const representedWallClock = Date.UTC(
      localDate.year,
      localDate.month - 1,
      localDate.day,
      localDate.hour,
      localDate.minute,
      localDate.second
    );
    const adjustment = targetWallClock - representedWallClock;

    if (adjustment === 0) break;
    timestamp += adjustment;
  }

  return new Date(timestamp);
}

export function getDashboardDateRange(period, timeZone, now = new Date()) {
  if (!DASHBOARD_PERIODS.includes(period)) return null;
  if (period === "all") {
    return {
      period,
      timeZone,
      from: new Date(0),
      to: new Date(now.getTime() + 1),
    };
  }

  const currentDate = getZonedDateParts(now, timeZone);
  let startDate = {
    year: currentDate.year,
    month: currentDate.month,
    day: currentDate.day,
  };
  let endDate;

  if (period === "today") {
    endDate = addCalendarDays(startDate, 1);
  } else if (period === "week") {
    const weekday = new Date(
      Date.UTC(startDate.year, startDate.month - 1, startDate.day)
    ).getUTCDay();
    startDate = addCalendarDays(startDate, -((weekday + 6) % 7));
    endDate = addCalendarDays(startDate, 7);
  } else if (period === "month") {
    startDate = { ...startDate, day: 1 };
    endDate = addCalendarMonths(startDate, 1);
  } else if (period === "quarter") {
    startDate = {
      ...startDate,
      month: Math.floor((startDate.month - 1) / 3) * 3 + 1,
      day: 1,
    };
    endDate = addCalendarMonths(startDate, 3);
  } else {
    startDate = { ...startDate, month: 1, day: 1 };
    endDate = addCalendarMonths(startDate, 12);
  }

  return {
    period,
    timeZone,
    from: getZonedMidnightUtc(startDate, timeZone),
    to: getZonedMidnightUtc(endDate, timeZone),
  };
}

function parseDateParts(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
  const [year, month, day] = value.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function getDashboardCustomDateRange(fromValue, toValue, timeZone) {
  const fromParts = parseDateParts(fromValue);
  const toParts = parseDateParts(toValue);
  if (!fromParts || !toParts) return null;

  const fromWallClock = Date.UTC(fromParts.year, fromParts.month - 1, fromParts.day);
  const toWallClock = Date.UTC(toParts.year, toParts.month - 1, toParts.day);
  if (fromWallClock > toWallClock) return null;

  const endDate = addCalendarDays(toParts, 1);
  return {
    period: "custom",
    timeZone,
    from: getZonedMidnightUtc(fromParts, timeZone),
    to: getZonedMidnightUtc(endDate, timeZone),
  };
}

export function buildDashboardBudgetBuckets(
  period,
  range,
  rows,
  timeZone
) {
  const granularity =
    period === "all" || period === "quarter" || period === "year"
      ? "month"
      : "day";
  const finalDate = new Date(range.to.getTime() - 1);
  const firstParts = getZonedDateParts(range.from, timeZone);
  const lastParts = getZonedDateParts(finalDate, timeZone);
  const budgetByKey = new Map(rows.map((row) => [row._id, row.budget]));
  const buckets = [];
  let cursor =
    granularity === "day"
      ? {
          year: firstParts.year,
          month: firstParts.month,
          day: firstParts.day,
        }
      : { year: firstParts.year, month: firstParts.month };

  while (
    cursor.year < lastParts.year ||
    (cursor.year === lastParts.year &&
      (cursor.month < lastParts.month ||
        (cursor.month === lastParts.month &&
          (granularity === "month" || cursor.day <= lastParts.day))))
  ) {
    const key =
      granularity === "day"
        ? `${cursor.year}-${String(cursor.month).padStart(2, "0")}-${String(
            cursor.day
          ).padStart(2, "0")}`
        : `${cursor.year}-${String(cursor.month).padStart(2, "0")}`;

    buckets.push({
      key,
      budget: budgetByKey.get(key) || 0,
    });
    cursor =
      granularity === "day"
        ? addCalendarDays(cursor, 1)
        : addCalendarMonths(cursor, 1);
  }

  return { granularity, buckets };
}
