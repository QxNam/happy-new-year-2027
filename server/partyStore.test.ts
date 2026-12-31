import test from "node:test";
import assert from "node:assert/strict";
import { PartyStore } from "./partyStore.ts";
import {
  MAX_CHAT_LENGTH,
  MAX_ORBS,
  PARTY_WORLD_HEIGHT,
  PARTY_WORLD_WIDTH,
  PLAYER_PADDING_X,
  PLAYER_PADDING_Y,
} from "../src/shared/partyTypes.ts";

test("joinPlayer creates player idempotently and populates orbs", () => {
  const store = new PartyStore(() => 0.5);
  const first = store.joinPlayer("Test Room!", "p1", "  Lan Anh  ", "rose", "non-la", 1000);
  assert.equal(first.roomId, "test-room");
  assert.equal(first.player.name, "Lan Anh");
  assert.equal(first.player.color, "rose");
  assert.equal(first.player.accessory, "non-la");
  assert.equal(first.snapshot.orbs.length, MAX_ORBS);

  // Joining again with same id returns existing player without duplicating
  const second = store.joinPlayer("test-room", "p1", "Other Name", "ice", "scarf", 1500);
  assert.equal(second.snapshot.players.length, 1);
  assert.equal(second.player.name, "Lan Anh");
});

test("movePlayer clamps coordinates within plaza boundaries", () => {
  const store = new PartyStore(() => 0.5);
  store.joinPlayer("room-a", "p1", "Minh");
  const moved = store.movePlayer("room-a", "p1", -500, 9999);
  assert.ok(moved);
  assert.equal(moved.player.x, PLAYER_PADDING_X);
  assert.equal(moved.player.y, PARTY_WORLD_HEIGHT - PLAYER_PADDING_Y);

  const movedRight = store.movePlayer("room-a", "p1", PARTY_WORLD_WIDTH + 900, -100);
  assert.ok(movedRight);
  assert.equal(movedRight.player.x, PARTY_WORLD_WIDTH - PLAYER_PADDING_X);
  assert.equal(movedRight.player.y, PLAYER_PADDING_Y);
});

test("movePlayer collects nearby firework orb atomically and spawns replacement", () => {
  let seed = 17;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const store = new PartyStore(rng);
  const joined = store.joinPlayer("room-collect", "p1", "Vy");
  const targetOrb = joined.snapshot.orbs[0];

  const moveRes = store.movePlayer("room-collect", "p1", targetOrb.x, targetOrb.y);
  assert.ok(moveRes);
  assert.ok(moveRes.collected.length >= 1);
  assert.equal(moveRes.collected[moveRes.collected.length - 1].collectedTotal, moveRes.collected.length);

  // Target orb is gone and plaza stays replenished to MAX_ORBS
  const after = store.getRoomSnapshot("room-collect");
  assert.equal(after.orbs.some((o) => o.id === targetOrb.id), false);
  assert.equal(after.orbs.length, MAX_ORBS);
});

test("postChat sanitizes length, ignores blank text, and rate limits spam", () => {
  const store = new PartyStore(() => 0.5);
  store.joinPlayer("chat-room", "p1", "An", "gold", "none", 1000);

  assert.equal(store.postChat("chat-room", "p1", "   ", 1100), null);

  const longText = "A".repeat(MAX_CHAT_LENGTH + 20);
  const msg = store.postChat("chat-room", "p1", longText, 1200);
  assert.ok(msg);
  assert.equal(msg.text.length, MAX_CHAT_LENGTH);

  // Immediate repeat within rate-limit window rejected
  assert.equal(store.postChat("chat-room", "p1", "Hello", 1250), null);
  assert.ok(store.postChat("chat-room", "p1", "Hello", 1600));
});

test("startCountdown and tick transition gathering -> countdown -> finale -> reset", () => {
  const store = new PartyStore(() => 0.5);
  const joined = store.joinPlayer("finale-room", "p1", "Nam");
  const orb = joined.snapshot.orbs[0];
  store.movePlayer("finale-room", "p1", orb.x, orb.y);

  const cd = store.startCountdown("finale-room", 5000, 10_000);
  assert.ok(cd);
  assert.equal(cd.countdownEndsAt, 15_000);

  // Before countdown finishes
  assert.equal(store.tick(14_999).length, 0);

  // At countdown == 0 -> finale triggers
  const startTransitions = store.tick(15_000);
  assert.equal(startTransitions.length, 1);
  assert.equal(startTransitions[0].event, "finale");
  if (startTransitions[0].event === "finale") {
    assert.ok(startTransitions[0].finale.totalFireworks >= 1);
    assert.equal(startTransitions[0].finale.topCollectors[0].name, "Nam");
  }

  // Starting another countdown during active finale is ignored
  assert.equal(store.startCountdown("finale-room", 5000, 16_000), null);

  // After finale ends -> room resets cleanly for next round
  const endTransitions = store.tick(40_000);
  assert.equal(endTransitions.length, 1);
  assert.equal(endTransitions[0].event, "reset");
  const snap = store.getRoomSnapshot("finale-room");
  assert.equal(snap.phase, "gathering");
  assert.equal(snap.collectedTotal, 0);
});
