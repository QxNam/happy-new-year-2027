import test from "node:test";
import assert from "node:assert/strict";
import {
  buildShareUrl,
  formatWishGreeting,
  getSuggestedWishes,
  pickRandomWish,
  readSharedWish,
  validateWishInput,
  WISH_TEMPLATES,
} from "./wishes";

test("formatWishGreeting adapts to tone and trims whitespace", () => {
  assert.equal(formatWishGreeting("  Lan Anh  ", "warm"), "Gửi Lan Anh");
  assert.equal(formatWishGreeting("Minh", "playful"), "Này Minh ơi,");
  assert.equal(formatWishGreeting("Thầy Nam", "formal"), "Kính gửi Thầy Nam");
  assert.equal(formatWishGreeting("   ", "warm"), "");
});

test("pickRandomWish excludes previous message when possible", () => {
  const first = WISH_TEMPLATES.warm[0];
  const next = pickRandomWish("warm", first, () => 0);
  assert.notEqual(next, first);
  assert.equal(next, WISH_TEMPLATES.warm[1]);
});

test("getSuggestedWishes prepends recipient and respects max length", () => {
  const items = getSuggestedWishes("warm", "An", 3);
  assert.equal(items.length, 3);
  assert.ok(items[0].startsWith("Gửi An, "));
  for (const item of items) {
    assert.ok(item.length <= 180);
  }
});

test("validateWishInput rejects empty and overlong values", () => {
  assert.ok(validateWishInput("   ", "An") !== null);
  assert.ok(validateWishInput("a".repeat(181), "An") !== null);
  assert.ok(validateWishInput("Chúc mừng", "a".repeat(43)) !== null);
  assert.equal(validateWishInput("Chúc năm mới bình an!", "Lan"), null);
});

test("buildShareUrl and readSharedWish round-trip cleanly", () => {
  const payload = {
    message: "Chúc bạn năm 2027 rực rỡ!",
    to: "Hà My",
    tone: "playful" as const,
    scene: "hanoi" as const,
  };
  const url = buildShareUrl("https://example.com/", payload);
  const hash = new URL(url).hash;
  assert.deepEqual(readSharedWish(hash), payload);
});

test("readSharedWish returns null on invalid hash or falls back on unknown tone/scene", () => {
  assert.equal(readSharedWish(""), null);
  assert.equal(readSharedWish("#to=An"), null);
  const decoded = readSharedWish("#wish=Chuc+vui&to=An&tone=invalid&scene=invalid");
  assert.deepEqual(decoded, {
    message: "Chuc vui",
    to: "An",
    tone: "warm",
    scene: "saigon",
  });
});
