import {
  DEFAULT_ROOM_ID,
  isAvatarAccessory,
  isAvatarColor,
  MAX_NAME_LENGTH,
  sanitizeRoomId,
} from "../shared/partyTypes";
import type { AvatarAccessoryId, AvatarColorId } from "../shared/partyTypes";
import { isVehicleId, type VehicleId } from "../shared/trafficTypes";

const SESSION_KEY = "ketdown-2027-session";

export interface PlayerSession {
  name: string;
  color: AvatarColorId;
  accessory: AvatarAccessoryId;
  roomId: string;
  vehicle: VehicleId;
  fireworksCarried: number;
  soundEnabled: boolean;
  fxEnabled: boolean;
  lowGraphics: boolean;
}

const DEFAULT_SESSION: PlayerSession = {
  name: "",
  color: "gold",
  accessory: "non-la",
  roomId: DEFAULT_ROOM_ID,
  vehicle: "motorbike",
  fireworksCarried: 0,
  soundEnabled: true,
  fxEnabled: true,
  lowGraphics: false,
};

export function loadPlayerSession(fallbackName = "", fallbackRoomId = DEFAULT_ROOM_ID): PlayerSession {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SESSION,
        name: fallbackName.trim().slice(0, MAX_NAME_LENGTH),
        roomId: sanitizeRoomId(fallbackRoomId),
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerSession>;
    return {
      name:
        typeof parsed.name === "string" && parsed.name.trim()
          ? parsed.name.trim().slice(0, MAX_NAME_LENGTH)
          : fallbackName.trim().slice(0, MAX_NAME_LENGTH),
      color: isAvatarColor(parsed.color) ? parsed.color : "gold",
      accessory: isAvatarAccessory(parsed.accessory) ? parsed.accessory : "non-la",
      roomId: sanitizeRoomId(parsed.roomId ?? fallbackRoomId),
      vehicle: isVehicleId(parsed.vehicle) ? parsed.vehicle : "motorbike",
      fireworksCarried:
        typeof parsed.fireworksCarried === "number" && Number.isFinite(parsed.fireworksCarried)
          ? Math.min(20, Math.max(0, Math.floor(parsed.fireworksCarried)))
          : 0,
      soundEnabled: typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : true,
      fxEnabled: typeof parsed.fxEnabled === "boolean" ? parsed.fxEnabled : true,
      lowGraphics: typeof parsed.lowGraphics === "boolean" ? parsed.lowGraphics : false,
    };
  } catch {
    return {
      ...DEFAULT_SESSION,
      name: fallbackName.trim().slice(0, MAX_NAME_LENGTH),
      roomId: sanitizeRoomId(fallbackRoomId),
    };
  }
}

export function savePlayerSession(patch: Partial<PlayerSession>): PlayerSession {
  const current = loadPlayerSession();
  const next: PlayerSession = {
    ...current,
    ...patch,
    name: (patch.name ?? current.name).trim().slice(0, MAX_NAME_LENGTH),
    roomId: sanitizeRoomId(patch.roomId ?? current.roomId),
    fireworksCarried: Math.min(
      20,
      Math.max(0, Math.floor(patch.fireworksCarried ?? current.fireworksCarried))
    ),
  };
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  } catch {
    // Storage may be unavailable; in-memory state still works.
  }
  return next;
}
