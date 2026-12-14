import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateProratedPay,
  countScheduledDays,
  isScheduledWeekday,
  payableDayWeight,
  sumPayableDays,
} from "./payrollCalculations.mjs";

test("counts Monday-Friday workdays for the whole payroll month", () => {
  assert.equal(countScheduledDays(2026, 1), 22);
});

test("counts present, remote, paid leave, and half-days as payable", () => {
  assert.equal(payableDayWeight("present"), 1);
  assert.equal(payableDayWeight("remote"), 1);
  assert.equal(payableDayWeight("leave"), 1);
  assert.equal(payableDayWeight("half-day"), 0.5);
  assert.equal(payableDayWeight("absent"), 0);
});

test("ignores weekend attendance and treats missing dates as unpaid", () => {
  assert.equal(isScheduledWeekday("2026-01-03"), false);
  assert.equal(
    sumPayableDays([
      { date: "2026-01-05", status: "present" },
      { date: "2026-01-06", status: "half-day" },
      { date: "2026-01-07", status: "absent" },
      { date: "2026-01-03", status: "present" },
    ]),
    1.5
  );
});

test("prorates the monthly base by payable scheduled workdays", () => {
  assert.equal(calculateProratedPay(2200, 11, 22), 1100);
  assert.equal(calculateProratedPay(2200, 3.5, 22), 350);
});
