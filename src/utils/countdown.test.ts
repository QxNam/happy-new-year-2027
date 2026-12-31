import test from "node:test";
import assert from "node:assert/strict";
import {
  formatCountdownLabel,
  getCountdownParts,
  getMidnightCelebrationRemainingMs,
  isPlazaAutoUnlocked,
  MIDNIGHT_CELEBRATION_DURATION_MS,
  padTwo,
} from "./countdown";

test("padTwo pads single digits correctly", () => {
  assert.equal(padTwo(0), "00");
  assert.equal(padTwo(7), "07");
  assert.equal(padTwo(12), "12");
});

test("getCountdownParts returns reached state when past target", () => {
  const target = Date.UTC(2027, 0, 1, 0, 0, 0);
  const parts = getCountdownParts(target + 5000, target);
  assert.deepEqual(parts, { days: 0, hours: 0, minutes: 0, seconds: 0, reached: true });
  assert.equal(formatCountdownLabel(parts), "Đã bước sang năm mới 2027");
});

test("getCountdownParts computes remaining days, hours, minutes, seconds accurately", () => {
  const target = Date.UTC(2027, 0, 1, 0, 0, 0);
  const now = target - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000;
  const parts = getCountdownParts(now, target);
  assert.deepEqual(parts, { days: 2, hours: 3, minutes: 4, seconds: 5, reached: false });
  assert.equal(formatCountdownLabel(parts), "Còn 2 ngày 03:04:05 đến giao thừa");
});

test("formatCountdownLabel omits days when under 24 hours", () => {
  const target = Date.UTC(2027, 0, 1, 0, 0, 0);
  const now = target - (5 * 3600 + 9 * 60 + 1) * 1000;
  const parts = getCountdownParts(now, target);
  assert.equal(formatCountdownLabel(parts), "Còn 05:09:01 đến giao thừa");
});

test("isPlazaAutoUnlocked unlocks during the final 30 seconds before midnight and after", () => {
  const target = Date.UTC(2027, 0, 1, 0, 0, 0);
  assert.equal(isPlazaAutoUnlocked(target - 31_000, target), false);
  assert.equal(isPlazaAutoUnlocked(target - 30_000, target), true);
  assert.equal(isPlazaAutoUnlocked(target - 10_000, target), true);
  assert.equal(isPlazaAutoUnlocked(target, target), true);
  assert.equal(isPlazaAutoUnlocked(target + 60_000, target), true);
});

test("getMidnightCelebrationRemainingMs spans exactly 10 minutes from midnight", () => {
  const target = Date.UTC(2027, 0, 1, 0, 0, 0);
  assert.equal(getMidnightCelebrationRemainingMs(target - 1000, target), 0);
  assert.equal(getMidnightCelebrationRemainingMs(target, target), MIDNIGHT_CELEBRATION_DURATION_MS);
  assert.equal(
    getMidnightCelebrationRemainingMs(target + 4 * 60_000, target),
    6 * 60_000
  );
  assert.equal(
    getMidnightCelebrationRemainingMs(target + MIDNIGHT_CELEBRATION_DURATION_MS, target),
    0
  );
  assert.equal(
    getMidnightCelebrationRemainingMs(target + MIDNIGHT_CELEBRATION_DURATION_MS + 5000, target),
    0
  );
});
