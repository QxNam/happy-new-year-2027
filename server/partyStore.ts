import {
  AVATAR_ACCESSORIES,
  AVATAR_COLORS,
  clampPlazaPosition,
  COLLECT_RADIUS,
  FINALE_DURATION_MS,
  isAvatarAccessory,
  isAvatarColor,
  MAX_CHAT_HISTORY,
  MAX_CHAT_LENGTH,
  MAX_NAME_LENGTH,
  MAX_ORBS,
  PARTY_WORLD_HEIGHT,
  PARTY_WORLD_WIDTH,
  PLAYER_PADDING_X,
  PLAYER_PADDING_Y,
  QUICK_COUNTDOWN_MS,
  ROOM_FIREWORK_GOAL,
  sanitizeRoomId,
} from "../src/shared/partyTypes.ts";
import type {
  AvatarAccessoryId,
  AvatarColorId,
  FireworkOrb,
  PartyChatMessage,
  PartyFinaleSummary,
  PartyPhase,
  PartyPlayer,
  PartyRoomSnapshot,
} from "../src/shared/partyTypes.ts";

const ORB_TINTS = ["#ffd18b", "#ff81ad", "#cba6ff", "#9fe5ff", "#fff0c9"];
const ORB_KINDS: ReadonlyArray<FireworkOrb["kind"]> = ["spark", "bundle", "star"];

interface RoomState {
  roomId: string;
  phase: PartyPhase;
  countdownEndsAt: number | null;
  finale: PartyFinaleSummary | null;
  collectedTotal: number;
  players: Map<string, PartyPlayer>;
  orbs: Map<string, FireworkOrb>;
  messages: PartyChatMessage[];
  lastChatByPlayer: Map<string, number>;
  seq: number;
}

export interface CollectResult {
  orb: FireworkOrb;
  playerCount: number;
  collectedTotal: number;
  goal: number;
  newOrb: FireworkOrb | null;
}

export class PartyStore {
  private rooms: Map<string, RoomState> = new Map();
  private randomFn: () => number;

  constructor(randomFn: () => number = Math.random) {
    this.randomFn = randomFn;
  }

  public getOrCreateRoom(rawRoomId?: string, now = Date.now()): RoomState {
    const roomId = sanitizeRoomId(rawRoomId);
    let room = this.rooms.get(roomId);
    if (!room) {
      room = {
        roomId,
        phase: "gathering",
        countdownEndsAt: null,
        finale: null,
        collectedTotal: 0,
        players: new Map(),
        orbs: new Map(),
        messages: [],
        lastChatByPlayer: new Map(),
        seq: 0,
      };
      this.rooms.set(roomId, room);
      this.fillOrbs(room, now);
    }
    return room;
  }

  public getRoomSnapshot(rawRoomId: string, now = Date.now()): PartyRoomSnapshot {
    const room = this.getOrCreateRoom(rawRoomId, now);
    return {
      roomId: room.roomId,
      phase: room.phase,
      countdownEndsAt: room.countdownEndsAt,
      finale: room.finale,
      serverTime: now,
      collectedTotal: room.collectedTotal,
      goal: ROOM_FIREWORK_GOAL,
      players: Array.from(room.players.values()).map((p) => ({ ...p })),
      orbs: Array.from(room.orbs.values()).map((o) => ({ ...o })),
      messages: room.messages.map((m) => ({ ...m })),
    };
  }

  public joinPlayer(
    rawRoomId: string,
    playerId: string,
    rawName: string,
    rawColor?: unknown,
    rawAccessory?: unknown,
    now = Date.now(),
    initialFireworks = 0
  ): { roomId: string; player: PartyPlayer; snapshot: PartyRoomSnapshot } {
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

    const safeCarry =
      typeof initialFireworks === "number" && Number.isFinite(initialFireworks)
        ? Math.min(10, Math.max(0, Math.floor(initialFireworks)))
        : 0;

    const spawnX =
      PARTY_WORLD_WIDTH * 0.25 + this.randomFn() * (PARTY_WORLD_WIDTH * 0.5);
    const spawnY =
      PARTY_WORLD_HEIGHT * 0.42 + this.randomFn() * (PARTY_WORLD_HEIGHT * 0.4);
    const pos = clampPlazaPosition(spawnX, spawnY);

    const player: PartyPlayer = {
      id: playerId,
      name: cleanName,
      color,
      accessory,
      x: pos.x,
      y: pos.y,
      facing: spawnX > PARTY_WORLD_WIDTH / 2 ? "left" : "right",
      dancing: false,
      fireworksCollected: safeCarry,
      chatText: null,
      chatAt: 0,
    };

    room.players.set(playerId, player);
    room.collectedTotal += safeCarry;
    this.fillOrbs(room, now);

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
    if (room.players.size === 0) {
      this.rooms.delete(roomId);
    }
    return deleted;
  }

  public movePlayer(
    rawRoomId: string,
    playerId: string,
    x: number,
    y: number,
    facing?: "left" | "right",
    now = Date.now()
  ): { player: PartyPlayer; collected: CollectResult[] } | null {
    const room = this.rooms.get(sanitizeRoomId(rawRoomId));
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

    const prevX = player.x;
    const pos = clampPlazaPosition(x, y);
    player.x = pos.x;
    player.y = pos.y;
    if (facing === "left" || facing === "right") {
      player.facing = facing;
    } else if (Math.abs(pos.x - prevX) > 0.5) {
      player.facing = pos.x > prevX ? "right" : "left";
    }

    const collected: CollectResult[] = [];
    for (const [orbId, orb] of Array.from(room.orbs.entries())) {
      const dist = Math.hypot(orb.x - player.x, orb.y - player.y);
      if (dist <= COLLECT_RADIUS) {
        room.orbs.delete(orbId);
        player.fireworksCollected += 1;
        room.collectedTotal += 1;
        const newOrb = room.orbs.size < MAX_ORBS ? this.createOrb(room, now) : null;
        if (newOrb) {
          room.orbs.set(newOrb.id, newOrb);
        }
        collected.push({
          orb,
          playerCount: player.fireworksCollected,
          collectedTotal: room.collectedTotal,
          goal: ROOM_FIREWORK_GOAL,
          newOrb,
        });
      }
    }

    return { player: { ...player }, collected };
  }

  public setDancing(rawRoomId: string, playerId: string, active: boolean): PartyPlayer | null {
    const room = this.rooms.get(sanitizeRoomId(rawRoomId));
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;
    player.dancing = Boolean(active);
    return { ...player };
  }

  public postChat(
    rawRoomId: string,
    playerId: string,
    rawText: string,
    now = Date.now(),
    minIntervalMs = 300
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
      id: `${room.roomId}-m-${room.seq}`,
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

  public startCountdown(
    rawRoomId: string,
    durationMs = QUICK_COUNTDOWN_MS,
    now = Date.now()
  ): { countdownEndsAt: number; serverTime: number } | null {
    const room = this.rooms.get(sanitizeRoomId(rawRoomId));
    if (!room) return null;
    if (room.phase === "finale") return null;

    const safeDuration = Math.min(60_000, Math.max(3_000, Math.round(durationMs)));
    room.phase = "countdown";
    room.countdownEndsAt = now + safeDuration;
    room.finale = null;

    return { countdownEndsAt: room.countdownEndsAt, serverTime: now };
  }

  public tick(now = Date.now()): Array<
    | { roomId: string; event: "finale"; finale: PartyFinaleSummary }
    | { roomId: string; event: "reset"; snapshot: PartyRoomSnapshot }
  > {
    const transitions: Array<
      | { roomId: string; event: "finale"; finale: PartyFinaleSummary }
      | { roomId: string; event: "reset"; snapshot: PartyRoomSnapshot }
    > = [];

    for (const room of this.rooms.values()) {
      if (room.phase === "countdown" && room.countdownEndsAt !== null && now >= room.countdownEndsAt) {
        const topCollectors = Array.from(room.players.values())
          .sort((a, b) => b.fireworksCollected - a.fireworksCollected)
          .slice(0, 3)
          .map((p) => ({ name: p.name, count: p.fireworksCollected, color: p.color }));

        const intensity = Math.min(3, Math.max(1, 1 + room.collectedTotal / 8));
        const finale: PartyFinaleSummary = {
          startedAt: now,
          endsAt: now + FINALE_DURATION_MS,
          totalFireworks: room.collectedTotal,
          intensity,
          topCollectors,
        };

        room.phase = "finale";
        room.countdownEndsAt = null;
        room.finale = finale;

        transitions.push({ roomId: room.roomId, event: "finale", finale });
      } else if (room.phase === "finale" && room.finale && now >= room.finale.endsAt) {
        room.phase = "gathering";
        room.countdownEndsAt = null;
        room.finale = null;
        room.collectedTotal = 0;
        for (const p of room.players.values()) {
          p.fireworksCollected = 0;
        }
        room.orbs.clear();
        this.fillOrbs(room, now);
        transitions.push({
          roomId: room.roomId,
          event: "reset",
          snapshot: this.getRoomSnapshot(room.roomId, now),
        });
      }
    }

    return transitions;
  }

  public getActiveRoomIds(): string[] {
    return Array.from(this.rooms.keys());
  }

  private fillOrbs(room: RoomState, now: number): void {
    while (room.orbs.size < MAX_ORBS) {
      const orb = this.createOrb(room, now);
      room.orbs.set(orb.id, orb);
    }
  }

  private createOrb(room: RoomState, now: number): FireworkOrb {
    room.seq += 1;
    let x = PARTY_WORLD_WIDTH / 2;
    let y = PARTY_WORLD_HEIGHT / 2;

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidateX =
        PLAYER_PADDING_X +
        40 +
        this.randomFn() * (PARTY_WORLD_WIDTH - (PLAYER_PADDING_X + 40) * 2);
      const candidateY =
        PLAYER_PADDING_Y +
        32 +
        this.randomFn() * (PARTY_WORLD_HEIGHT - (PLAYER_PADDING_Y + 32) * 2);
      x = candidateX;
      y = candidateY;

      let overlaps = false;
      for (const existing of room.orbs.values()) {
        if (Math.hypot(existing.x - candidateX, existing.y - candidateY) < 90) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) break;
    }

    const tint = ORB_TINTS[Math.floor(this.randomFn() * ORB_TINTS.length) % ORB_TINTS.length];
    const kind = ORB_KINDS[Math.floor(this.randomFn() * ORB_KINDS.length) % ORB_KINDS.length];

    return {
      id: `${room.roomId}-o-${room.seq}`,
      x: Math.round(x),
      y: Math.round(y),
      tint,
      kind,
      spawnedAt: now,
    };
  }
}
