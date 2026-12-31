import test from "node:test";
import assert from "node:assert/strict";
import { PartyStore } from "./partyStore.ts";
import { NEW_YEAR_2027_VN_MS, TrafficStore } from "./trafficStore.ts";
import {
  ASPHALT_MIN_Y,
  clampTrafficPosition,
  computeTrafficLevel,
  evaluateTrafficTitle,
  TOP_SIDEWALK_MIN_Y,
  TRAFFIC_FINISH_X,
} from "../src/shared/trafficTypes.ts";
import { verifyPlazaPassword } from "../src/shared/partyTypes.ts";

function makeRng(seed = 42): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test("clampTrafficPosition keeps cars on asphalt and lets foot/bicycle use sidewalks", () => {
  const carPos = clampTrafficPosition(300, 20, "car");
  assert.ok(carPos.y >= ASPHALT_MIN_Y, "car must stay on asphalt");
  assert.equal(carPos.onSidewalk, false);

  const footPos = clampTrafficPosition(300, 50, "foot");
  assert.ok(footPos.y >= TOP_SIDEWALK_MIN_Y && footPos.y < ASPHALT_MIN_Y);
  assert.equal(footPos.onSidewalk, true);
});

test("TrafficStore joins player, spawns lucky items, and collects atomically", () => {
  const store = new TrafficStore(makeRng(7));
  const now = NEW_YEAR_2027_VN_MS - 300_000;
  const joined = store.joinPlayer("giao-thua-2027", "p1", "Lan Anh", "rose", "non-la", "motorbike", now);
  assert.equal(joined.player.vehicle, "motorbike");
  assert.ok(joined.snapshot.luckyItems.length >= 10);

  const firstItem = joined.snapshot.luckyItems[0];
  const moveRes = store.movePlayer("giao-thua-2027", "p1", firstItem.x, firstItem.y, 120, "right", now + 200);
  assert.ok(moveRes);
  assert.ok(moveRes.pickups.length >= 1);
  assert.equal(moveRes.player.luckyCollected, moveRes.pickups.length);
});

test("TrafficStore enforces cooldowns for horn, emoji, and chat", () => {
  const store = new TrafficStore(makeRng(11));
  const now = NEW_YEAR_2027_VN_MS - 600_000;
  store.joinPlayer("r1", "p1", "Minh", "gold", "none", "car", now);

  assert.ok(store.triggerHorn("r1", "p1", now));
  assert.equal(store.triggerHorn("r1", "p1", now + 200), null);
  assert.ok(store.triggerHorn("r1", "p1", now + 1000));

  assert.ok(store.triggerEmoji("r1", "p1", "🔥", now));
  assert.equal(store.triggerEmoji("r1", "p1", "😂", now + 150), null);
  assert.ok(store.triggerEmoji("r1", "p1", "😂", now + 700));

  assert.ok(store.postChat("r1", "p1", "Chúc mừng năm mới!", now));
  assert.equal(store.postChat("r1", "p1", "Spam", now + 100), null);
  assert.ok(store.postChat("r1", "p1", "Cố lên!", now + 400));
});

test("TrafficStore awards Đến kịp giao thừa on finish and Kẹt xe xuyên năm at midnight", () => {
  const store = new TrafficStore(makeRng(3));
  const now = NEW_YEAR_2027_VN_MS - 10_000;
  store.joinPlayer("r2", "winner", "An", "teal", "star-band", "motorbike", now);
  store.joinPlayer("r2", "stuck", "Bình", "vermilion", "scarf", "car", now);

  const arrived = store.movePlayer("r2", "winner", TRAFFIC_FINISH_X + 5, 200, 140, "right", now + 500);
  assert.ok(arrived?.justArrived);
  assert.equal(arrived?.player.titleId, "den_kip");

  const transitions = store.tick(NEW_YEAR_2027_VN_MS + 100);
  const midnight = transitions.find((t) => t.event === "midnight");
  assert.ok(midnight);
  if (midnight && midnight.event === "midnight") {
    assert.equal(midnight.titles.winner, "den_kip");
    assert.equal(midnight.titles.stuck, "xuyen_nam");
  }
});

test("TrafficStore handles player joining after midnight cleanly", () => {
  const store = new TrafficStore(makeRng(99));
  const after = NEW_YEAR_2027_VN_MS + 120_000;
  const joined = store.joinPlayer("late", "p-late", "Khánh", "ice", "lantern", "foot", after);
  assert.equal(joined.snapshot.midnightReached, true);
  assert.equal(joined.snapshot.phase, "midnight");
  assert.equal(joined.player.titleId, "xuyen_nam");
});

test("evaluateTrafficTitle prioritizes vua_coi and ho_phap appropriately", () => {
  assert.equal(
    evaluateTrafficTitle({
      arrived: false,
      midnightReached: false,
      hornsCount: 10,
      luckyCollected: 1,
      elapsedMs: 10_000,
      distanceTraveled: 100,
    }),
    "vua_coi"
  );
  assert.equal(
    evaluateTrafficTitle({
      arrived: false,
      midnightReached: false,
      hornsCount: 2,
      luckyCollected: 5,
      elapsedMs: 10_000,
      distanceTraveled: 100,
    }),
    "ho_phap"
  );
});

test("computeTrafficLevel scales up during rush events and last 5 minutes", () => {
  assert.equal(computeTrafficLevel(1, null, 30 * 60_000), "smooth");
  assert.equal(computeTrafficLevel(3, "sudden_rush", 2 * 60_000), "gridlock");
});

test("PartyStore carries initialFireworks from Đại lộ kẹt xe safely", () => {
  const pStore = new PartyStore(makeRng(5));
  const res = pStore.joinPlayer("giao-thua-2027", "u1", "Hương", "gold", "non-la", 1000, 4);
  assert.equal(res.player.fireworksCollected, 4);
  assert.equal(res.snapshot.collectedTotal, 4);

  // Clamps excessively large values
  const res2 = pStore.joinPlayer("giao-thua-2027", "u2", "Tùng", "teal", "none", 1000, 999);
  assert.equal(res2.player.fireworksCollected, 10);
});

test("verifyPlazaPassword accepts ilovevietnam case-insensitively and rejects wrong values", () => {
  assert.equal(verifyPlazaPassword("ilovevietnam"), true);
  assert.equal(verifyPlazaPassword("  ILoveVietnam  "), true);
  assert.equal(verifyPlazaPassword("wrong"), false);
  assert.equal(verifyPlazaPassword(""), false);
});

test("TrafficStore spawns Three Kingdoms hero cards, transforms player for 10s, and emits funny battle-cry chat", () => {
  const store = new TrafficStore(makeRng(21));
  const now = NEW_YEAR_2027_VN_MS - 300_000;
  const joined = store.joinPlayer("tam-quoc", "hero1", "qxnam", "gold", "non-la", "car", now);
  const heroCard = joined.snapshot.luckyItems.find((item) => item.kind.startsWith("hero_"));
  assert.ok(heroCard, "should spawn at least one Three Kingdoms hero card");

  const moveRes = store.movePlayer("tam-quoc", "hero1", heroCard.x, heroCard.y, 180, "right", now + 200);
  assert.ok(moveRes);
  const heroPickup = moveRes.pickups.find((p) => p.heroId);
  assert.ok(heroPickup?.heroId, "picking up hero card should return heroId");
  assert.equal(heroPickup.heroUntil, now + 200 + 10_000);
  assert.ok(heroPickup.autoChat && heroPickup.autoChat.text.length > 0, "should emit funny hero chat");
  assert.equal(moveRes.player.heroId, heroPickup.heroId);
});

test("TrafficStore spawns Trẻ Trâu card and arrests player when caught by CSGT", () => {
  const store = new TrafficStore(makeRng(33));
  const now = NEW_YEAR_2027_VN_MS - 300_000;
  const joined = store.joinPlayer("chay-pho", "tt1", "qxnam", "vermilion", "none", "motorbike", now);
  const treTrauCard = joined.snapshot.luckyItems.find((item) => item.kind === "hero_tre_trau");
  assert.ok(treTrauCard, "should spawn an early Trẻ Trâu card near the start");

  const moveRes = store.movePlayer("chay-pho", "tt1", treTrauCard.x, treTrauCard.y, 180, "right", now + 200);
  assert.ok(moveRes);
  const pickup = moveRes.pickups.find((p) => p.heroId === "tre_trau");
  assert.ok(pickup, "picking up hero_tre_trau should transform player into tre_trau");
  assert.equal(moveRes.player.heroId, "tre_trau");

  const arrested = store.arrestPlayer("chay-pho", "tt1", now + 1500);
  assert.ok(arrested, "arrestPlayer should handcuff Trẻ Trâu when hitting CSGT");
  assert.equal(arrested.arrestedUntil, now + 1500 + 3_500);
  assert.ok(arrested.autoChat && arrested.autoChat.text.length > 0);

  const snap = store.getRoomSnapshot("chay-pho", now + 1600);
  const player = snap.players.find((p) => p.id === "tt1");
  assert.equal(player?.heroId, null, "arrest should immediately clear Trẻ Trâu transformation");
  assert.equal(player?.arrestedUntil, now + 1500 + 3_500);
});
