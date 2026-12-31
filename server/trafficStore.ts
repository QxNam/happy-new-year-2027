import {
  AVATAR_ACCESSORIES,
  AVATAR_COLORS,
  isAvatarAccessory,
  isAvatarColor,
  MAX_CHAT_HISTORY,
  MAX_CHAT_LENGTH,
  MAX_NAME_LENGTH,
  QUICK_COUNTDOWN_MS,
  sanitizeRoomId,
} from "../src/shared/partyTypes.ts";
import type { AvatarAccessoryId, AvatarColorId, PartyChatMessage } from "../src/shared/partyTypes.ts";
import {
  ASPHALT_MAX_Y,
  ASPHALT_MIN_Y,
  BOTTOM_SIDEWALK_MAX_Y,
  BOTTOM_SIDEWALK_MIN_Y,
  clampTrafficPosition,
  computeTrafficLevel,
  EMOJI_COOLDOWN_MS,
  evaluateTrafficTitle,
  HORN_COOLDOWN_MS,
  INTERSECTIONS,
  isVehicleId,
  ROAD_LENGTH,
  TOP_SIDEWALK_MAX_Y,
  TOP_SIDEWALK_MIN_Y,
  TRAFFIC_CHAT_COOLDOWN_MS,
  TRAFFIC_EVENT_DEFS,
  TRAFFIC_FINISH_X,
  TRAFFIC_MAX_LUCKY_ITEMS,
  TRAFFIC_PICKUP_RADIUS,
} from "../src/shared/trafficTypes.ts";
import type {
  LuckyItem,
  TitleId,
  TrafficEventState,
  TrafficLevel,
  TrafficPhase,
  TrafficPlayer,
  TrafficRoomSnapshot,
  VehicleId,
} from "../src/shared/trafficTypes.ts";

export const NEW_YEAR_2027_VN_MS = Date.UTC(2026, 11, 31, 17, 0, 0);
const LUCKY_KINDS: ReadonlyArray<LuckyItem["kind"]> = ["lixi", "firework", "clover"];
const LIGHT_GREEN_MS = 14_000;
const LIGHT_RED_MS = 8_000;

interface TrafficRoomState {
  roomId: string;
  phase: TrafficPhase;
  countdownEndsAt: number;
  midnightTriggered: boolean;
  level: TrafficLevel;
  activeEvent: TrafficEventState | null;
  nextEventAt: number;
  trafficLightRed: boolean;
  lightChangedAt: number;
  players: Map<string, TrafficPlayer>;
  luckyItems: Map<string, LuckyItem>;
  messages: PartyChatMessage[];
  lastChatByPlayer: Map<string, number>;
  lastHornByPlayer: Map<string, number>;
  lastEmojiByPlayer: Map<string, number>;
  seq: number;
}

export interface TrafficPickupResult {
  item: LuckyItem;
  playerLucky: number;
  newItem: LuckyItem | null;
}

export type TrafficTickTransition =
  | { roomId: string; event: "event"; activeEvent: TrafficEventState | null; level: TrafficLevel }
  | { roomId: string; event: "light"; red: boolean; changedAt: number }
  | { roomId: string; event: "midnight"; serverTime: number; titles: Record<string, TitleId> };

export class TrafficStore {
  private rooms: Map<string, TrafficRoomState> = new Map();
  private randomFn: () => number;

  constructor(randomFn: () => number = Math.random) {
    this.randomFn = randomFn;
  }

  public getOrCreateRoom(rawRoomId?: string, now = Date.now()): TrafficRoomState {
    const roomId = sanitizeRoomId(rawRoomId);
    let room = this.rooms.get(roomId);
    if (!room) {
      const alreadyMidnight = now >= NEW_YEAR_2027_VN_MS;
      room = {
        roomId,
        phase: alreadyMidnight ? "midnight" : "driving",
        countdownEndsAt: NEW_YEAR_2027_VN_MS,
        midnightTriggered: alreadyMidnight,
        level: computeTrafficLevel(0, null, NEW_YEAR_2027_VN_MS - now),
        activeEvent: null,
        nextEventAt: now + 9_000 + Math.round(this.randomFn() * 6_000),
        trafficLightRed: false,
        lightChangedAt: now,
        players: new Map(),
        luckyItems: new Map(),
        messages: [],
        lastChatByPlayer: new Map(),
        lastHornByPlayer: new Map(),
        lastEmojiByPlayer: new Map(),
        seq: 0,
      };
      this.rooms.set(roomId, room);
      this.fillLuckyItems(room, now);
    }
    return room;
  }

  public getRoomSnapshot(rawRoomId: string, now = Date.now()): TrafficRoomSnapshot {
    const room = this.getOrCreateRoom(rawRoomId, now);
    const players = Array.from(room.players.values()).map((p) => ({ ...p }));
    const arrivedCount = players.filter((p) => p.arrived).length;
    return {
      roomId: room.roomId,
      phase: room.phase,
      level: room.level,
      countdownEndsAt: room.countdownEndsAt,
      serverTime: now,
      activeEvent: room.activeEvent ? { ...room.activeEvent } : null,
      players,
      luckyItems: Array.from(room.luckyItems.values()).map((item) => ({ ...item })),
      messages: room.messages.map((m) => ({ ...m })),
      arrivedCount,
      midnightReached: room.midnightTriggered || now >= room.countdownEndsAt,
      trafficLightRed: room.trafficLightRed,
      lightChangedAt: room.lightChangedAt,
    };
  }

  public joinPlayer(
    rawRoomId: string,
    playerId: string,
    rawName: string,
    rawColor?: unknown,
    rawAccessory?: unknown,
    rawVehicle?: unknown,
    now = Date.now()
  ): { roomId: string; player: TrafficPlayer; snapshot: TrafficRoomSnapshot } {
    const room = this.getOrCreateRoom(rawRoomId, now);
    const existing = room.players.get(playerId);
    if (existing) {
      return {
        roomId: room.roomId,
        player: { ...existing },
        snapshot: this.getRoomSnapshot(room.roomId, now),
      };
    }

    const cleanName = rawName.trim().slice(0, MAX_NAME_LENGTH) || "Khách xuân";
    const color: AvatarColorId = isAvatarColor(rawColor)
      ? rawColor
      : AVATAR_COLORS[room.players.size % AVATAR_COLORS.length].id;
    const accessory: AvatarAccessoryId = isAvatarAccessory(rawAccessory)
      ? rawAccessory
      : AVATAR_ACCESSORIES[room.players.size % AVATAR_ACCESSORIES.length].id;
    const vehicle: VehicleId = isVehicleId(rawVehicle) ? rawVehicle : "motorbike";

    const spawnX = 95 + this.randomFn() * 140;
    const spawnY =
      vehicle === "foot"
        ? TOP_SIDEWALK_MIN_Y + 20 + this.randomFn() * 16
        : ASPHALT_MIN_Y + 34 + this.randomFn() * (ASPHALT_MAX_Y - ASPHALT_MIN_Y - 68);
    const clamped = clampTrafficPosition(spawnX, spawnY, vehicle);

    const player: TrafficPlayer = {
      id: playerId,
      name: cleanName,
      color,
      accessory,
      vehicle,
      x: clamped.x,
      y: clamped.y,
      facing: "right",
      speed: 0,
      arrived: false,
      arrivedAt: null,
      luckyCollected: 0,
      hornsCount: 0,
      distanceTraveled: 0,
      joinedAt: now,
      chatText: null,
      chatAt: 0,
      emojiText: null,
      emojiAt: 0,
      hornAt: 0,
      titleId: room.midnightTriggered ? "xuyen_nam" : "tan_binh",
    };

    room.players.set(playerId, player);
    room.level = computeTrafficLevel(
      room.players.size,
      room.activeEvent?.kind ?? null,
      room.countdownEndsAt - now
    );
    this.fillLuckyItems(room, now);

    return {
      roomId: room.roomId,
      player: { ...player },
      snapshot: this.getRoomSnapshot(room.roomId, now),
    };
  }

  public leavePlayer(rawRoomId: string, playerId: string): boolean {
    const roomId = sanitizeRoomId(rawRoomId);
    const room = this.rooms.get(roomId);
    if (!room) return false;
    const deleted = room.players.delete(playerId);
    room.lastChatByPlayer.delete(playerId);
    room.lastHornByPlayer.delete(playerId);
    room.lastEmojiByPlayer.delete(playerId);
    if (room.players.size === 0) {
      this.rooms.delete(roomId);
    } else {
      room.level = computeTrafficLevel(
        room.players.size,
        room.activeEvent?.kind ?? null,
        room.countdownEndsAt - Date.now()
      );
    }
    return deleted;
  }

  public movePlayer(
    rawRoomId: string,
    playerId: string,
    x: number,
    y: number,
    speed = 0,
    facing?: "left" | "right",
    now = Date.now()
  ): { player: TrafficPlayer; pickups: TrafficPickupResult[]; justArrived: boolean; arrivedCount: number } | null {
    const room = this.rooms.get(sanitizeRoomId(rawRoomId));
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

    const prevX = player.x;
    const prevY = player.y;
    const pos = clampTrafficPosition(x, y, player.vehicle);
    const stepDist = Math.hypot(pos.x - prevX, pos.y - prevY);
    player.x = pos.x;
    player.y = pos.y;
    player.speed = Number.isFinite(speed) ? Math.max(0, Math.min(300, speed)) : 0;
    if (stepDist < 220) {
      player.distanceTraveled += stepDist;
    }
    if (facing === "left" || facing === "right") {
      player.facing = facing;
    } else if (Math.abs(pos.x - prevX) > 0.4) {
      player.facing = pos.x >= prevX ? "right" : "left";
    }

    const pickups: TrafficPickupResult[] = [];
    for (const [itemId, item] of Array.from(room.luckyItems.entries())) {
      if (Math.hypot(item.x - player.x, item.y - player.y) <= TRAFFIC_PICKUP_RADIUS) {
        room.luckyItems.delete(itemId);
        player.luckyCollected += 1;
        const newItem =
          room.luckyItems.size < TRAFFIC_MAX_LUCKY_ITEMS ? this.createLuckyItem(room, now) : null;
        if (newItem) {
          room.luckyItems.set(newItem.id, newItem);
        }
        pickups.push({
          item,
          playerLucky: player.luckyCollected,
          newItem,
        });
      }
    }

    let justArrived = false;
    if (!player.arrived && player.x >= TRAFFIC_FINISH_X) {
      player.arrived = true;
      player.arrivedAt = now;
      player.titleId = "den_kip";
      justArrived = true;
    } else if (!player.arrived) {
      player.titleId = evaluateTrafficTitle({
        arrived: false,
        midnightReached: room.midnightTriggered,
        hornsCount: player.hornsCount,
        luckyCollected: player.luckyCollected,
        elapsedMs: now - player.joinedAt,
        distanceTraveled: player.distanceTraveled,
      });
    }

    const arrivedCount = Array.from(room.players.values()).filter((p) => p.arrived).length;
    return { player: { ...player }, pickups, justArrived, arrivedCount };
  }

  public triggerHorn(rawRoomId: string, playerId: string, now = Date.now()): TrafficPlayer | null {
    const room = this.rooms.get(sanitizeRoomId(rawRoomId));
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;

    const lastAt = room.lastHornByPlayer.get(playerId) ?? 0;
    if (now - lastAt < HORN_COOLDOWN_MS) return null;
    room.lastHornByPlayer.set(playerId, now);

    player.hornAt = now;
    player.hornsCount += 1;
    player.titleId = evaluateTrafficTitle({
      arrived: player.arrived,
      midnightReached: room.midnightTriggered,
      hornsCount: player.hornsCount,
      luckyCollected: player.luckyCollected,
      elapsedMs: now - player.joinedAt,
      distanceTraveled: player.distanceTraveled,
    });
    return { ...player };
  }

  public triggerEmoji(
    rawRoomId: string,
    playerId: string,
    rawEmoji: string,
    now = Date.now()
  ): { playerId: string; emoji: string; at: number } | null {
    const room = this.rooms.get(sanitizeRoomId(rawRoomId));
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;

    const emoji = rawEmoji.trim().slice(0, 8);
    if (!emoji) return null;

    const lastAt = room.lastEmojiByPlayer.get(playerId) ?? 0;
    if (now - lastAt < EMOJI_COOLDOWN_MS) return null;
    room.lastEmojiByPlayer.set(playerId, now);

    player.emojiText = emoji;
    player.emojiAt = now;
    return { playerId: player.id, emoji, at: now };
  }

  public postChat(
    rawRoomId: string,
    playerId: string,
    rawText: string,
    now = Date.now(),
    minIntervalMs = TRAFFIC_CHAT_COOLDOWN_MS
  ): PartyChatMessage | null {
    const room = this.rooms.get(sanitizeRoomId(rawRoomId));
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;

    const cleanText = rawText.trim().replace(/\s+/g, " ").slice(0, MAX_CHAT_LENGTH);
    if (!cleanText) return null;

    const lastAt = room.lastChatByPlayer.get(playerId) ?? 0;
    if (now - lastAt < minIntervalMs) return null;
    room.lastChatByPlayer.set(playerId, now);

    player.chatText = cleanText;
    player.chatAt = now;

    room.seq += 1;
    const msg: PartyChatMessage = {
      id: `${room.roomId}-t-${room.seq}`,
      playerId: player.id,
      name: player.name,
      color: player.color,
      text: cleanText,
      at: now,
    };

    room.messages.push(msg);
    if (room.messages.length > MAX_CHAT_HISTORY) {
      room.messages.shift();
    }

    return msg;
  }

  public markArrived(
    rawRoomId: string,
    playerId: string,
    now = Date.now()
  ): { playerId: string; titleId: TitleId; arrivedAt: number; arrivedCount: number } | null {
    const room = this.rooms.get(sanitizeRoomId(rawRoomId));
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;
    if (!player.arrived) {
      player.arrived = true;
      player.arrivedAt = now;
      player.titleId = "den_kip";
    }
    const arrivedCount = Array.from(room.players.values()).filter((p) => p.arrived).length;
    return {
      playerId: player.id,
      titleId: player.titleId,
      arrivedAt: player.arrivedAt ?? now,
      arrivedCount,
    };
  }

  public startCountdown(
    rawRoomId: string,
    durationMs = QUICK_COUNTDOWN_MS,
    now = Date.now()
  ): { countdownEndsAt: number; serverTime: number } {
    const room = this.getOrCreateRoom(rawRoomId, now);
    const safeDuration = Math.min(60_000, Math.max(3_000, Math.round(durationMs)));
    room.phase = "countdown";
    room.midnightTriggered = false;
    room.countdownEndsAt = now + safeDuration;
    return { countdownEndsAt: room.countdownEndsAt, serverTime: now };
  }

  public tick(now = Date.now()): TrafficTickTransition[] {
    const transitions: TrafficTickTransition[] = [];

    for (const room of this.rooms.values()) {
      // Check midnight / synced countdown reaching 0
      if (!room.midnightTriggered && now >= room.countdownEndsAt) {
        room.midnightTriggered = true;
        room.phase = "midnight";
        const titles: Record<string, TitleId> = {};
        for (const player of room.players.values()) {
          player.titleId = evaluateTrafficTitle({
            arrived: player.arrived,
            midnightReached: true,
            hornsCount: player.hornsCount,
            luckyCollected: player.luckyCollected,
            elapsedMs: now - player.joinedAt,
            distanceTraveled: player.distanceTraveled,
          });
          titles[player.id] = player.titleId;
        }
        transitions.push({ roomId: room.roomId, event: "midnight", serverTime: now, titles });
      }

      // Cycle traffic lights smoothly
      const lightElapsed = now - room.lightChangedAt;
      const forceRed = room.activeEvent?.kind === "red_light_60s";
      if (!room.trafficLightRed && (forceRed || lightElapsed >= LIGHT_GREEN_MS)) {
        room.trafficLightRed = true;
        room.lightChangedAt = now;
        transitions.push({ roomId: room.roomId, event: "light", red: true, changedAt: now });
      } else if (room.trafficLightRed && !forceRed && lightElapsed >= LIGHT_RED_MS) {
        room.trafficLightRed = false;
        room.lightChangedAt = now;
        transitions.push({ roomId: room.roomId, event: "light", red: false, changedAt: now });
      }

      // Random event lifecycle
      if (room.activeEvent && now >= room.activeEvent.endsAt) {
        room.activeEvent = null;
        room.nextEventAt = now + 11_000 + Math.round(this.randomFn() * 7_000);
        room.level = computeTrafficLevel(
          room.players.size,
          null,
          room.countdownEndsAt - now
        );
        transitions.push({
          roomId: room.roomId,
          event: "event",
          activeEvent: null,
          level: room.level,
        });
      } else if (!room.activeEvent && room.players.size > 0 && !room.midnightTriggered && now >= room.nextEventAt) {
        const def =
          TRAFFIC_EVENT_DEFS[Math.floor(this.randomFn() * TRAFFIC_EVENT_DEFS.length) % TRAFFIC_EVENT_DEFS.length];
        room.seq += 1;
        const intersectionX =
          INTERSECTIONS[Math.floor(this.randomFn() * INTERSECTIONS.length) % INTERSECTIONS.length];
        const nextEvent: TrafficEventState = {
          id: `${room.roomId}-ev-${room.seq}`,
          kind: def.kind,
          title: def.title,
          subtitle: def.subtitle,
          startedAt: now,
          endsAt: now + def.durationMs,
          intersectionX: def.kind === "red_light_60s" ? intersectionX : undefined,
        };
        room.activeEvent = nextEvent;
        if (def.kind === "lucky_drop") {
          this.fillLuckyItems(room, now);
        }
        room.level = computeTrafficLevel(
          room.players.size,
          nextEvent.kind,
          room.countdownEndsAt - now
        );
        transitions.push({
          roomId: room.roomId,
          event: "event",
          activeEvent: { ...nextEvent },
          level: room.level,
        });
      }
    }

    return transitions;
  }

  private fillLuckyItems(room: TrafficRoomState, now: number): void {
    while (room.luckyItems.size < TRAFFIC_MAX_LUCKY_ITEMS) {
      const item = this.createLuckyItem(room, now);
      room.luckyItems.set(item.id, item);
    }
  }

  private createLuckyItem(room: TrafficRoomState, now: number): LuckyItem {
    room.seq += 1;
    let x = 350;
    let y = 200;

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const candidateX = 180 + this.randomFn() * (ROAD_LENGTH - 340);
      const zone = this.randomFn();
      const candidateY =
        zone < 0.25
          ? TOP_SIDEWALK_MIN_Y + 12 + this.randomFn() * (TOP_SIDEWALK_MAX_Y - TOP_SIDEWALK_MIN_Y - 24)
          : zone > 0.78
            ? BOTTOM_SIDEWALK_MIN_Y +
              12 +
              this.randomFn() * (BOTTOM_SIDEWALK_MAX_Y - BOTTOM_SIDEWALK_MIN_Y - 24)
            : ASPHALT_MIN_Y + 24 + this.randomFn() * (ASPHALT_MAX_Y - ASPHALT_MIN_Y - 48);
      x = candidateX;
      y = candidateY;

      let overlaps = false;
      for (const existing of room.luckyItems.values()) {
        if (Math.hypot(existing.x - candidateX, existing.y - candidateY) < 95) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) break;
    }

    const kind = LUCKY_KINDS[Math.floor(this.randomFn() * LUCKY_KINDS.length) % LUCKY_KINDS.length];
    return {
      id: `${room.roomId}-l-${room.seq}`,
      x: Math.round(x),
      y: Math.round(y),
      kind,
      spawnedAt: now,
    };
  }
}
