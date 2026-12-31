import {
  ASPHALT_MAX_Y,
  ASPHALT_MIN_Y,
  INTERSECTIONS,
  ROAD_LENGTH,
} from "../../shared/trafficTypes";
import type {
  NpcVehicle,
  ObstacleKind,
  RoadObstacle,
  TrafficEventState,
  TrafficLevel,
} from "../../shared/trafficTypes";

const NPC_COLORS = [
  "#f4b965",
  "#ff7ba5",
  "#63b3ed",
  "#38b2ac",
  "#e8544f",
  "#b794f4",
  "#f6e05e",
  "#fb923c",
  "#a3e635",
  "#e2e8f0",
];
const BROKEN_CAR_COLORS = ["#64748b", "#94a3b8", "#b45309", "#9f1239", "#3b82f6"];
const LANE_CENTERS = [132, 188, 246, 304];

export function createInitialNpcs(): NpcVehicle[] {
  const npcs: NpcVehicle[] = [];
  let idx = 0;

  // 5x vehicle density: 25 + 30 + 30 + 25 = 110 NPC vehicles packed across the 6.6km boulevard
  for (let lane = 0; lane < LANE_CENTERS.length; lane += 1) {
    const laneY = LANE_CENTERS[lane];
    const count = lane === 1 || lane === 2 ? 30 : 25;
    for (let i = 0; i < count; i += 1) {
      idx += 1;
      const roll = (idx * 37 + lane * 11) % 10;
      const kind: NpcVehicle["kind"] =
        roll === 0 && (lane === 0 || lane === 3)
          ? "bus"
          : roll < 5
            ? "car"
            : "motorbike";
      const width = kind === "bus" ? 88 : kind === "car" ? 54 : 30;
      const height = kind === "bus" ? 32 : kind === "car" ? 26 : 16;
      const baseSpeed = kind === "bus" ? 32 : kind === "car" ? 40 : 56;
      const jitter = ((idx * 29) % 44) - 22;
      const x = Math.max(
        130,
        Math.min(
          ROAD_LENGTH - 150,
          150 + ((i + lane * 0.27) / count) * (ROAD_LENGTH - 320) + jitter
        )
      );
      npcs.push({
        id: `npc-${idx}`,
        kind,
        x,
        y: laneY + ((idx % 5) - 2) * 2.5,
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

const OBSTACLE_SEQUENCE: ReadonlyArray<ObstacleKind> = [
  "pothole",
  "broken_car",
  "police_check",
  "flood_puddle",
  "pothole",
  "construction",
  "broken_car",
  "pothole",
  "police_check",
  "construction",
  "flood_puddle",
  "broken_car",
];

function isNearIntersection(x: number): boolean {
  for (const ix of INTERSECTIONS) {
    if (Math.abs(ix - x) < 115) return true;
  }
  return false;
}

export function createRoadObstacles(): RoadObstacle[] {
  const obstacles: RoadObstacle[] = [];
  let seq = 0;

  // Deterministic, well-spaced obstacles from 340m to 6320m so every lane remains passable by weaving
  for (let x = 350; x < ROAD_LENGTH - 260; x += 190) {
    const offset = ((seq * 53) % 70) - 35;
    let posX = x + offset;
    if (isNearIntersection(posX)) {
      posX += 110;
      if (posX >= ROAD_LENGTH - 240 || isNearIntersection(posX)) {
        seq += 1;
        continue;
      }
    }

    const kind = OBSTACLE_SEQUENCE[seq % OBSTACLE_SEQUENCE.length];
    // Stagger lanes so obstacles never form an impassable wall
    const laneIndex =
      kind === "police_check"
        ? seq % 2 === 0
          ? 0
          : 3
        : (seq * 3 + 1) % LANE_CENTERS.length;
    const y = LANE_CENTERS[laneIndex];

    if (kind === "pothole") {
      obstacles.push({
        id: `obs-${seq}`,
        kind,
        x: posX,
        y,
        width: 44,
        height: 26,
        slowFactor: 0.34,
        slowDurationMs: 1200,
        solid: false,
      });
    } else if (kind === "flood_puddle") {
      obstacles.push({
        id: `obs-${seq}`,
        kind,
        x: posX,
        y,
        width: 78,
        height: 36,
        slowFactor: 0.46,
        slowDurationMs: 750,
        solid: false,
      });
    } else if (kind === "broken_car") {
      obstacles.push({
        id: `obs-${seq}`,
        kind,
        x: posX,
        y,
        width: 60,
        height: 28,
        slowFactor: 0.24,
        slowDurationMs: 1000,
        solid: true,
        color: BROKEN_CAR_COLORS[seq % BROKEN_CAR_COLORS.length],
      });
    } else if (kind === "police_check") {
      obstacles.push({
        id: `obs-${seq}`,
        kind,
        x: posX,
        y,
        width: 74,
        height: 46,
        slowFactor: 0.2,
        slowDurationMs: 2200,
        solid: false,
      });
    } else {
      // construction roadwork barrier
      obstacles.push({
        id: `obs-${seq}`,
        kind: "construction",
        x: posX,
        y,
        width: 68,
        height: 30,
        slowFactor: 0.25,
        slowDurationMs: 950,
        solid: true,
      });
    }

    seq += 1;
  }

  return obstacles;
}

export function stepNpcs(
  npcs: NpcVehicle[],
  dt: number,
  options: {
    trafficLevel: TrafficLevel;
    redLight: boolean;
    activeEvent: TrafficEventState | null;
    paused: boolean;
    obstacles?: RoadObstacle[];
  }
): void {
  if (options.paused) return;

  const densityFactor =
    options.trafficLevel === "gridlock"
      ? 0.26
      : options.trafficLevel === "jammed"
        ? 0.46
        : options.trafficLevel === "busy"
          ? 0.7
          : 0.96;

  const obstacles = options.obstacles ?? [];
  const policeEvent = options.activeEvent?.kind === "police_checkpoint";

  for (let i = 0; i < npcs.length; i += 1) {
    const npc = npcs[i];
    let targetSpeed = npc.speed * densityFactor * (policeEvent ? 0.65 : 1);

    // Stalled car event temporarily stops several mid-lane cars across the boulevard
    if (options.activeEvent?.kind === "stalled_car" && i % 9 === 2) {
      npc.stalled = true;
      targetSpeed = 0;
    } else if (options.activeEvent?.kind === "photo_npc" && i % 16 === 4) {
      npc.stalled = true;
      targetSpeed = 0;
    } else {
      npc.stalled = false;
    }

    // Stop politely near red-light stop lines
    if (options.redLight && targetSpeed > 0) {
      for (const ix of INTERSECTIONS) {
        const stopLine = ix - 44;
        const dist = stopLine - (npc.x + npc.width * 0.5);
        if (dist >= -6 && dist <= 52) {
          targetSpeed = 0;
          break;
        }
      }
    }

    // Slow down politely near obstacles (potholes, broken cars, police checkpoints)
    if (targetSpeed > 0 && obstacles.length > 0) {
      for (let k = 0; k < obstacles.length; k += 1) {
        const obs = obstacles[k];
        if (Math.abs(obs.y - npc.y) > 26) continue;
        const gap = obs.x - obs.width * 0.5 - (npc.x + npc.width * 0.5);
        if (gap > -obs.width && gap < 48) {
          targetSpeed *= obs.kind === "police_check" ? 0.35 : obs.solid ? 0.45 : 0.6;
          break;
        }
      }
    }

    // Maintain tight bumper-to-bumper gap behind NPC in the same lane
    if (targetSpeed > 0) {
      for (let j = 0; j < npcs.length; j += 1) {
        if (i === j) continue;
        const other = npcs[j];
        if (other.laneIndex !== npc.laneIndex) continue;
        const gap = other.x - other.width * 0.5 - (npc.x + npc.width * 0.5);
        if (gap > -6 && gap < 26) {
          targetSpeed = 0;
          break;
        }
        if (gap >= 26 && gap < 68) {
          targetSpeed = Math.min(targetSpeed, 24 * densityFactor);
        }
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
      { x: 1620, y: 268 },
      { x: 2680, y: 188 },
      { x: 3720, y: 246 },
      { x: 4820, y: 160 },
      { x: 5780, y: 280 },
    ];
  }
  return [];
}
