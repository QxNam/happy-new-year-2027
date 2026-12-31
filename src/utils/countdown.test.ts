import test from "node:test";
import assert from "node:assert/strict";
import { formatCountdownLabel, getCountdownParts, padTwo } from "./countdown";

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
