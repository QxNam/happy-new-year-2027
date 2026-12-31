import {
  ASPHALT_MAX_Y,
  ASPHALT_MIN_Y,
  INTERSECTIONS,
  ROAD_LENGTH,
} from "../../shared/trafficTypes";
import type { NpcVehicle, TrafficEventState, TrafficLevel } from "../../shared/trafficTypes";

const NPC_COLORS = ["#f4b965", "#ff7ba5", "#63b3ed", "#38b2ac", "#e8544f", "#b794f4", "#f6e05e"];
const LANE_CENTERS = [132, 188, 246, 304];

export function createInitialNpcs(): NpcVehicle[] {
  const npcs: NpcVehicle[] = [];
  let idx = 0;

  for (let lane = 0; lane < LANE_CENTERS.length; lane += 1) {
    const laneY = LANE_CENTERS[lane];
    const count = lane === 1 || lane === 2 ? 6 : 5;
    for (let i = 0; i < count; i += 1) {
      idx += 1;
      const roll = (idx * 37) % 10;
      const kind: NpcVehicle["kind"] =
        roll === 0 && (lane === 0 || lane === 3)
          ? "bus"
          : roll < 5
            ? "car"
            : "motorbike";
      const width = kind === "bus" ? 88 : kind === "car" ? 54 : 30;
      const height = kind === "bus" ? 32 : kind === "car" ? 26 : 16;
      const baseSpeed = kind === "bus" ? 34 : kind === "car" ? 42 : 58;
      const x = 180 + ((i + lane * 0.35) / count) * (ROAD_LENGTH - 320);
      npcs.push({
        id: `npc-${idx}`,
        kind,
        x,
        y: laneY + ((idx % 3) - 1) * 3,
        laneIndex: lane,
        speed: baseSpeed + ((idx * 13) % 24),
        color: kind === "bus" ? "#d94545" : NPC_COLORS[idx % NPC_COLORS.length],
        width,
        height,
        stalled: false,
      });
    }
  }

  return npcs;
}

export function stepNpcs(
  npcs: NpcVehicle[],
  dt: number,
  options: {
    trafficLevel: TrafficLevel;
    redLight: boolean;
    activeEvent: TrafficEventState | null;
    paused: boolean;
  }
): void {
  if (options.paused) return;

  const densityFactor =
    options.trafficLevel === "gridlock"
      ? 0.28
      : options.trafficLevel === "jammed"
        ? 0.48
        : options.trafficLevel === "busy"
          ? 0.72
          : 1;

  for (let i = 0; i < npcs.length; i += 1) {
    const npc = npcs[i];
    let targetSpeed = npc.speed * densityFactor;

    // Stalled car event temporarily stops one mid-lane car
    if (options.activeEvent?.kind === "stalled_car" && i % 7 === 2) {
      npc.stalled = true;
      targetSpeed = 0;
    } else if (options.activeEvent?.kind === "photo_npc" && i === 4) {
      npc.stalled = true;
      targetSpeed = 0;
    } else {
      npc.stalled = false;
    }

    // Stop politely near red-light stop lines
    if (options.redLight) {
      for (const ix of INTERSECTIONS) {
        const stopLine = ix - 44;
        const dist = stopLine - (npc.x + npc.width * 0.5);
        if (dist >= -6 && dist <= 52) {
          targetSpeed = 0;
          break;
        }
      }
    }

    // Maintain polite gap behind NPC in the same lane
    for (let j = 0; j < npcs.length; j += 1) {
      if (i === j) continue;
      const other = npcs[j];
      if (Math.abs(other.y - npc.y) > 22) continue;
      const gap = other.x - other.width * 0.5 - (npc.x + npc.width * 0.5);
      if (gap > -4 && gap < 32) {
        targetSpeed = 0;
        break;
      }
      if (gap >= 32 && gap < 72) {
        targetSpeed = Math.min(targetSpeed, 26 * densityFactor);
      }
    }

    npc.x += targetSpeed * dt;
    if (npc.x > ROAD_LENGTH - 110) {
      npc.x = -npc.width * 0.5 + 16;
    }

    // Keep safely inside asphalt
    if (npc.y < ASPHALT_MIN_Y + npc.height * 0.5) npc.y = ASPHALT_MIN_Y + npc.height * 0.5;
    if (npc.y > ASPHALT_MAX_Y - npc.height * 0.5) npc.y = ASPHALT_MAX_Y - npc.height * 0.5;
  }
}

export function getPhotoNpcSpots(activeEvent: TrafficEventState | null): Array<{ x: number; y: number }> {
  if (activeEvent?.kind === "photo_npc") {
    return [
      { x: 640, y: 215 },
      { x: 1210, y: 268 },
    ];
  }
  return [];
}
