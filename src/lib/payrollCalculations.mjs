export function countScheduledDays(year, month) {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let scheduledDays = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (weekday !== 0 && weekday !== 6) scheduledDays += 1;
  }
  return scheduledDays;
}

export function isScheduledWeekday(date) {
  const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return weekday !== 0 && weekday !== 6;
}

export function payableDayWeight(status) {
  if (["present", "remote", "leave"].includes(status)) return 1;
  return status === "half-day" ? 0.5 : 0;
}

export function sumPayableDays(records) {
  return records.reduce(
    (total, record) =>
      total +
      (isScheduledWeekday(record.date) ? payableDayWeight(record.status) : 0),
    0
  );
}

export function calculateProratedPay(monthlySalary, payableDays, scheduledDays) {
  return (
    Math.round(
      ((monthlySalary / scheduledDays) * payableDays + Number.EPSILON) * 100
    ) / 100
  );
}
