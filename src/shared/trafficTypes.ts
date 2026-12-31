import type { AvatarAccessoryId, AvatarColorId, PartyChatMessage } from "./partyTypes.ts";

export type VehicleId = "motorbike" | "car" | "bicycle" | "foot";
export type TrafficLevel = "smooth" | "busy" | "jammed" | "gridlock";
export type TrafficPhase = "driving" | "countdown" | "midnight";
export type TrafficEventKind =
  | "red_light_60s"
  | "stalled_car"
  | "sudden_rush"
  | "photo_npc"
  | "pedestrian_lane"
  | "lucky_drop"
  | "cheer_wave";

export type TitleId =
  | "tan_binh"
  | "nhich_ga"
  | "kien_nhan"
  | "ho_phap"
  | "vua_coi"
  | "den_kip"
  | "xuyen_nam";

export const ROAD_LENGTH = 2000; // 2000m to Quảng trường giao thừa
export const ROAD_HEIGHT = 440;
export const TOP_SIDEWALK_MIN_Y = 46;
export const TOP_SIDEWALK_MAX_Y = 94;
export const ASPHALT_MIN_Y = 104;
export const ASPHALT_MAX_Y = 336;
export const BOTTOM_SIDEWALK_MIN_Y = 348;
export const BOTTOM_SIDEWALK_MAX_Y = 402;
export const INTERSECTIONS = [520, 1080, 1580] as const;
export const TRAFFIC_FINISH_X = ROAD_LENGTH - 72;
export const TRAFFIC_PICKUP_RADIUS = 38;
export const TRAFFIC_MAX_LUCKY_ITEMS = 12;
export const HORN_COOLDOWN_MS = 900;
export const EMOJI_COOLDOWN_MS = 600;
export const TRAFFIC_CHAT_COOLDOWN_MS = 300;
export const QUICK_TRAFFIC_EMOJIS = ["😭", "🔥", "🎉", "😂", "❤️", "🛵"] as const;

export interface VehicleMeta {
  id: VehicleId;
  label: string;
  tagline: string;
  maxSpeed: number; // world units/sec on clear asphalt
  sidewalkSpeed: number; // world units/sec on sidewalk / pedestrian lane
  width: number;
  height: number;
  sidewalkAllowed: boolean;
  jamPenalty: number; // 0..1 multiplier reduction when traffic jammed
  hornTone: number;
}

export const VEHICLE_LIST: ReadonlyArray<VehicleMeta> = [
  {
    id: "motorbike",
    label: "Xe máy",
    tagline: "Luồn lách thần tốc",
    maxSpeed: 175,
    sidewalkSpeed: 76,
    width: 34,
    height: 18,
    sidewalkAllowed: true,
    jamPenalty: 0.42,
    hornTone: 520,
  },
  {
    id: "car",
    label: "Ô tô",
    tagline: "Êm ái nhưng dễ kẹt",
    maxSpeed: 195,
    sidewalkSpeed: 0,
    width: 56,
    height: 28,
    sidewalkAllowed: false,
    jamPenalty: 0.65,
    hornTone: 320,
  },
  {
    id: "bicycle",
    label: "Xe đạp",
    tagline: "Nhỏ gọn đi vỉa hè",
    maxSpeed: 122,
    sidewalkSpeed: 108,
    width: 30,
    height: 16,
    sidewalkAllowed: true,
    jamPenalty: 0.25,
    hornTone: 880,
  },
  {
    id: "foot",
    label: "Đi bộ",
    tagline: "Bất tử trước kẹt xe",
    maxSpeed: 96,
    sidewalkSpeed: 112,
    width: 22,
    height: 22,
    sidewalkAllowed: true,
    jamPenalty: 0.08,
    hornTone: 660,
  },
];

export const TRAFFIC_LEVEL_LABELS: Record<TrafficLevel, string> = {
  smooth: "Thông thoáng",
  busy: "Bắt đầu đông",
  jammed: "Đông nghẹt",
  gridlock: "Kẹt cứng!",
};

export const TRAFFIC_FUNNY_QUOTES: ReadonlyArray<string> = [
  "Năm mới sắp đến, bạn thì chưa.",
  "Người ta bước sang năm mới, tôi nhích sang làn bên cạnh.",
  "2026 sắp kết thúc nhưng đoạn đường này thì chưa.",
  "Còn 200m, dự kiến đến nơi vào năm sau.",
  "Bạn không cô đơn. Chúng ta đang kẹt cùng nhau.",
  "Đèn đã xanh nhưng cuộc đời vẫn đỏ.",
  "Đường tắc, tinh thần không tắc.",
];

export const TRAFFIC_TITLES: Record<TitleId, { label: string; quote: string }> = {
  den_kip: {
    label: "Đến kịp giao thừa",
    quote: "Vượt mọi làn xe, chạm đúng khoảnh khắc 2027!",
  },
  xuyen_nam: {
    label: "Kẹt xe xuyên năm",
    quote: "Năm mới đã đến. Tôi thì chưa.",
  },
  vua_coi: {
    label: "Vua bấm còi",
    quote: "Bóp còi cho cả Hà Nội biết mình đang sốt ruột.",
  },
  ho_phap: {
    label: "Hộ pháp giao thông",
    quote: "Bình tĩnh gom may mắn giữa biển người đêm 30.",
  },
  kien_nhan: {
    label: "Bậc thầy kiên nhẫn",
    quote: "Đường đứng im nhưng nụ cười không đứng im.",
  },
  nhich_ga: {
    label: "Chiến thần nhích ga",
    quote: "Từng centimet một tiến về Quảng trường Hồ Gươm.",
  },
  tan_binh: {
    label: "Tân binh tắc đường",
    quote: "Lần đầu nếm mùi countdown giữa đại lộ.",
  },
};

export interface TrafficEventState {
  id: string;
  kind: TrafficEventKind;
  title: string;
  subtitle: string;
  startedAt: number;
  endsAt: number;
  intersectionX?: number;
}

export const TRAFFIC_EVENT_DEFS: ReadonlyArray<{
  kind: TrafficEventKind;
  title: string;
  subtitle: string;
  durationMs: number;
}> = [
  {
    kind: "red_light_60s",
    title: "Đèn đỏ 60 giây!",
    subtitle: "Hiển thị thế thôi, né lên vỉa hè hoặc chờ xíu là xanh!",
    durationMs: 8_500,
  },
  {
    kind: "stalled_car",
    title: "Xe phía trước đứng im",
    subtitle: "Hình như bác tài đang bật livestream countdown.",
    durationMs: 9_000,
  },
  {
    kind: "sudden_rush",
    title: "Đường đông đột xuất",
    subtitle: "Cả phố đổ ra đường cùng lúc hướng về Hồ Gươm!",
    durationMs: 10_000,
  },
  {
    kind: "photo_npc",
    title: "NPC mải chụp ảnh countdown",
    subtitle: "Giơ điện thoại check-in giữa đường, nhớ bấm còi nhắc nhẹ.",
    durationMs: 8_500,
  },
  {
    kind: "pedestrian_lane",
    title: "Mở lối đi dành cho người đi bộ!",
    subtitle: "Đi bộ & xe đạp được tăng tốc ở hai bên vỉa hè.",
    durationMs: 11_000,
  },
  {
    kind: "lucky_drop",
    title: "Mưa lì xì & pháo hoa mini",
    subtitle: "Nhanh tay nhặt vật phẩm may mắn dọc đường!",
    durationMs: 10_000,
  },
  {
    kind: "cheer_wave",
    title: "Cả phố cùng hô vang!",
    subtitle: "Mọi người đang cổ vũ nhau tiến về Quảng trường!",
    durationMs: 7_500,
  },
];

export interface TrafficPlayer {
  id: string;
  name: string;
  color: AvatarColorId;
  accessory: AvatarAccessoryId;
  vehicle: VehicleId;
  x: number;
  y: number;
  facing: "left" | "right";
  speed: number;
  arrived: boolean;
  arrivedAt: number | null;
  luckyCollected: number;
  hornsCount: number;
  distanceTraveled: number;
  joinedAt: number;
  chatText: string | null;
  chatAt: number;
  emojiText: string | null;
  emojiAt: number;
  hornAt: number;
  titleId: TitleId;
}

export interface LuckyItem {
  id: string;
  x: number;
  y: number;
  kind: "lixi" | "firework" | "clover";
  spawnedAt: number;
}

export interface NpcVehicle {
  id: string;
  kind: "bus" | "car" | "motorbike" | "photo_npc";
  x: number;
  y: number;
  laneIndex: number;
  speed: number;
  color: string;
  width: number;
  height: number;
  stalled: boolean;
}

export interface TrafficRoomSnapshot {
  roomId: string;
  phase: TrafficPhase;
  level: TrafficLevel;
  countdownEndsAt: number;
  serverTime: number;
  activeEvent: TrafficEventState | null;
  players: TrafficPlayer[];
  luckyItems: LuckyItem[];
  messages: PartyChatMessage[];
  arrivedCount: number;
  midnightReached: boolean;
  trafficLightRed: boolean;
  lightChangedAt: number;
}

export type TrafficClientEvent =
  | {
      type: "join";
      roomId?: string;
      name: string;
      color?: AvatarColorId;
      accessory?: AvatarAccessoryId;
      vehicle?: VehicleId;
    }
  | {
      type: "move";
      x: number;
      y: number;
      speed?: number;
      facing?: "left" | "right";
      distanceDelta?: number;
    }
  | { type: "horn" }
  | { type: "emoji"; emoji: string }
  | { type: "chat"; text: string }
  | { type: "arrive" }
  | { type: "start_countdown"; durationMs?: number }
  | { type: "ping" };

export type TrafficServerEvent =
  | { type: "init"; selfId: string; room: TrafficRoomSnapshot }
  | { type: "player:joined"; player: TrafficPlayer }
  | { type: "player:left"; playerId: string }
  | {
      type: "player:moved";
      playerId: string;
      x: number;
      y: number;
      speed: number;
      facing: "left" | "right";
      arrived: boolean;
    }
  | { type: "player:horn"; playerId: string; x: number; y: number; vehicle: VehicleId; count: number }
  | { type: "player:emoji"; playerId: string; emoji: string; at: number }
  | { type: "chat:new"; message: PartyChatMessage }
  | {
      type: "lucky:collected";
      itemId: string;
      playerId: string;
      playerLucky: number;
      x: number;
      y: number;
      kind: LuckyItem["kind"];
    }
  | { type: "lucky:spawned"; item: LuckyItem }
  | { type: "event:changed"; event: TrafficEventState | null; level: TrafficLevel }
  | { type: "light:changed"; red: boolean; changedAt: number }
  | { type: "player:arrived"; playerId: string; titleId: TitleId; arrivedAt: number; arrivedCount: number }
  | { type: "countdown:started"; countdownEndsAt: number; serverTime: number }
  | { type: "traffic:midnight"; serverTime: number; titles: Record<string, TitleId> }
  | { type: "error"; message: string }
  | { type: "pong"; serverTime: number };

export function isVehicleId(value: unknown): value is VehicleId {
  return VEHICLE_LIST.some((v) => v.id === value);
}

export function getVehicleMeta(id: VehicleId): VehicleMeta {
  return VEHICLE_LIST.find((v) => v.id === id) ?? VEHICLE_LIST[0];
}

export function clampTrafficPosition(
  x: number,
  y: number,
  vehicle: VehicleId
): { x: number; y: number; onSidewalk: boolean } {
  const meta = getVehicleMeta(vehicle);
  const minX = 32;
  const maxX = ROAD_LENGTH - 32;
  const minY = meta.sidewalkAllowed ? TOP_SIDEWALK_MIN_Y : ASPHALT_MIN_Y + meta.height * 0.45;
  const maxY = meta.sidewalkAllowed ? BOTTOM_SIDEWALK_MAX_Y : ASPHALT_MAX_Y - meta.height * 0.45;

  const clampedX = Math.min(maxX, Math.max(minX, x));
  const clampedY = Math.min(maxY, Math.max(minY, y));
  const onSidewalk = clampedY < ASPHALT_MIN_Y || clampedY > ASPHALT_MAX_Y;

  return {
    x: Math.round(clampedX * 10) / 10,
    y: Math.round(clampedY * 10) / 10,
    onSidewalk,
  };
}

export function evaluateTrafficTitle(stats: {
  arrived: boolean;
  midnightReached: boolean;
  hornsCount: number;
  luckyCollected: number;
  elapsedMs: number;
  distanceTraveled: number;
}): TitleId {
  if (stats.arrived) return "den_kip";
  if (stats.midnightReached) return "xuyen_nam";
  if (stats.hornsCount >= 8) return "vua_coi";
  if (stats.luckyCollected >= 4) return "ho_phap";
  if (stats.elapsedMs >= 45_000) return "kien_nhan";
  if (stats.distanceTraveled >= 600) return "nhich_ga";
  return "tan_binh";
}

export function computeTrafficLevel(
  playerCount: number,
  activeEventKind: TrafficEventKind | null,
  remainingMs: number
): TrafficLevel {
  let score = playerCount >= 6 ? 2 : playerCount >= 3 ? 1 : 0;
  if (remainingMs <= 5 * 60_000 && remainingMs > 0) score += 1;
  if (activeEventKind === "sudden_rush" || activeEventKind === "stalled_car") score += 1;
  if (activeEventKind === "red_light_60s") score += 1;
  if (activeEventKind === "pedestrian_lane") score = Math.max(0, score - 1);

  if (score >= 3) return "gridlock";
  if (score === 2) return "jammed";
  if (score === 1) return "busy";
  return "smooth";
}

export function getTrafficSpeedMultiplier(level: TrafficLevel, vehicle: VehicleId): number {
  const meta = getVehicleMeta(vehicle);
  const raw =
    level === "gridlock"
      ? 0.45
      : level === "jammed"
        ? 0.65
        : level === "busy"
          ? 0.85
          : 1;
  return 1 - (1 - raw) * meta.jamPenalty;
}

export function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return Math.abs(ax - bx) * 2 < aw + bw && Math.abs(ay - by) * 2 < ah + bh;
}

export function remainingMeters(x: number): number {
  return Math.max(0, Math.round(TRAFFIC_FINISH_X - x));
}
