export type AvatarColorId = "gold" | "rose" | "teal" | "lavender" | "vermilion" | "ice";
export type AvatarAccessoryId = "none" | "non-la" | "star-band" | "scarf" | "lantern";
export type PartyPhase = "gathering" | "countdown" | "finale";

export const PARTY_WORLD_WIDTH = 1200;
export const PARTY_WORLD_HEIGHT = 420;
export const PLAYER_PADDING_X = 48;
export const PLAYER_PADDING_Y = 44;
export const PLAYER_SPEED = 240; // world units per second
export const COLLECT_RADIUS = 56;
export const MAX_ORBS = 8;
export const ROOM_FIREWORK_GOAL = 20;
export const MAX_NAME_LENGTH = 24;
export const MAX_CHAT_LENGTH = 80;
export const MAX_ROOM_LENGTH = 32;
export const DEFAULT_ROOM_ID = "giao-thua-2027";
export const PLAZA_ACCESS_PASSWORD = "ilovevietnam";
export const QUICK_COUNTDOWN_MS = 10_000;
export const FINALE_DURATION_MS = 16_000;
export const CHAT_BUBBLE_DURATION_MS = 6_500;
export const MAX_CHAT_HISTORY = 30;

export function verifyPlazaPassword(raw: string): boolean {
  return raw.trim().toLowerCase() === PLAZA_ACCESS_PASSWORD;
}

export const AVATAR_COLORS: ReadonlyArray<{ id: AvatarColorId; label: string; hex: string; trim: string }> = [
  { id: "gold", label: "Vàng mai", hex: "#f4b965", trim: "#fff0c9" },
  { id: "rose", label: "Hồng đào", hex: "#ff7ba5", trim: "#ffe1ec" },
  { id: "vermilion", label: "Đỏ lì xì", hex: "#e8544f", trim: "#ffd9a0" },
  { id: "teal", label: "Xanh ngọc", hex: "#38b2ac", trim: "#d6f5f2" },
  { id: "lavender", label: "Tím oải hương", hex: "#b794f4", trim: "#f0e7ff" },
  { id: "ice", label: "Xanh băng", hex: "#63b3ed", trim: "#dff3ff" },
];

export const AVATAR_ACCESSORIES: ReadonlyArray<{ id: AvatarAccessoryId; label: string }> = [
  { id: "non-la", label: "Nón lá" },
  { id: "star-band", label: "Băng đô sao" },
  { id: "scarf", label: "Khăn choàng" },
  { id: "lantern", label: "Mũ đèn lồng" },
  { id: "none", label: "Đơn giản" },
];

export interface PartyPlayer {
  id: string;
  name: string;
  color: AvatarColorId;
  accessory: AvatarAccessoryId;
  x: number;
  y: number;
  facing: "left" | "right";
  dancing: boolean;
  fireworksCollected: number;
  chatText: string | null;
  chatAt: number;
}

export interface FireworkOrb {
  id: string;
  x: number;
  y: number;
  tint: string;
  kind: "spark" | "bundle" | "star";
  spawnedAt: number;
}

export interface PartyChatMessage {
  id: string;
  playerId: string;
  name: string;
  color: AvatarColorId;
  text: string;
  at: number;
}

export interface PartyFinaleSummary {
  startedAt: number;
  endsAt: number;
  totalFireworks: number;
  intensity: number;
  topCollectors: Array<{ name: string; count: number; color: AvatarColorId }>;
}

export interface PartyRoomSnapshot {
  roomId: string;
  phase: PartyPhase;
  countdownEndsAt: number | null;
  finale: PartyFinaleSummary | null;
  serverTime: number;
  collectedTotal: number;
  goal: number;
  players: PartyPlayer[];
  orbs: FireworkOrb[];
  messages: PartyChatMessage[];
}

export type PartyClientEvent =
  | {
      type: "join";
      roomId?: string;
      name: string;
      color?: AvatarColorId;
      accessory?: AvatarAccessoryId;
      initialFireworks?: number;
    }
  | { type: "move"; x: number; y: number; facing?: "left" | "right" }
  | { type: "chat"; text: string }
  | { type: "dance"; active: boolean }
  | { type: "start_countdown"; durationMs?: number }
  | { type: "ping" };

export type PartyServerEvent =
  | { type: "init"; selfId: string; room: PartyRoomSnapshot }
  | { type: "player:joined"; player: PartyPlayer }
  | { type: "player:left"; playerId: string }
  | { type: "player:moved"; playerId: string; x: number; y: number; facing: "left" | "right" }
  | { type: "player:dance"; playerId: string; dancing: boolean }
  | { type: "chat:new"; message: PartyChatMessage }
  | {
      type: "firework:collected";
      orbId: string;
      playerId: string;
      playerCount: number;
      collectedTotal: number;
      goal: number;
      x: number;
      y: number;
      tint: string;
    }
  | { type: "orb:spawned"; orb: FireworkOrb }
  | { type: "countdown:started"; countdownEndsAt: number; serverTime: number }
  | { type: "party:finale"; finale: PartyFinaleSummary; serverTime: number }
  | { type: "party:reset"; room: PartyRoomSnapshot }
  | { type: "error"; message: string }
  | { type: "pong"; serverTime: number };

export function sanitizeRoomId(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_ROOM_ID;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_ROOM_LENGTH);
  return cleaned || DEFAULT_ROOM_ID;
}

export function isAvatarColor(value: unknown): value is AvatarColorId {
  return AVATAR_COLORS.some((c) => c.id === value);
}

export function isAvatarAccessory(value: unknown): value is AvatarAccessoryId {
  return AVATAR_ACCESSORIES.some((a) => a.id === value);
}

export function getColorMeta(id: AvatarColorId): { id: AvatarColorId; label: string; hex: string; trim: string } {
  return AVATAR_COLORS.find((c) => c.id === id) ?? AVATAR_COLORS[0];
}

export function clampPlazaPosition(x: number, y: number): { x: number; y: number } {
  const clampedX = Math.min(PARTY_WORLD_WIDTH - PLAYER_PADDING_X, Math.max(PLAYER_PADDING_X, x));
  const clampedY = Math.min(PARTY_WORLD_HEIGHT - PLAYER_PADDING_Y, Math.max(PLAYER_PADDING_Y, y));
  return { x: Math.round(clampedX * 10) / 10, y: Math.round(clampedY * 10) / 10 };
}
