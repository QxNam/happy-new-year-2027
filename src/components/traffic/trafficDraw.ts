import { CHAT_BUBBLE_DURATION_MS, getColorMeta } from "../../shared/partyTypes";
import {
  ASPHALT_MAX_Y,
  ASPHALT_MIN_Y,
  BOTTOM_SIDEWALK_MIN_Y,
  HERO_ARREST_DURATION_MS,
  HERO_CARDS,
  HERO_TRANSFORM_DURATION_MS,
  heroIdFromLuckyKind,
  INTERSECTIONS,
  ROAD_HEIGHT,
  ROAD_LENGTH,
  TRAFFIC_FINISH_X,
} from "../../shared/trafficTypes";
import type {
  HeroId,
  LuckyItem,
  NpcVehicle,
  ObstacleKind,
  RoadObstacle,
  TrafficEventState,
  TrafficPlayer,
} from "../../shared/trafficTypes";

export interface RenderTrafficPlayer extends TrafficPlayer {
  renderX: number;
  renderY: number;
  moving: boolean;
  slowedKind?: ObstacleKind | null;
  heroLocalUntil?: number;
  arrestedLocalUntil?: number;
}

export interface HornWave {
  x: number;
  y: number;
  label: string;
  startedAt: number;
}

export interface TrafficPickupPop {
  x: number;
  y: number;
  label: string;
  startedAt: number;
}

export interface TrafficCamera {
  cameraX: number;
  scale: number;
  offsetY: number;
  viewWidth: number;
  viewHeight: number;
}

const SHOP_SIGNS = [
  { label: "PHỞ", color: "#e8544f", width: 120 },
  { label: "TRÀ ĐÁ", color: "#38b2ac", width: 108 },
  { label: "CÀ PHÊ", color: "#d69e2e", width: 128 },
  { label: "HOA ĐÀO", color: "#ff7ba5", width: 132 },
  { label: "BÁNH MÌ", color: "#f4b965", width: 124 },
  { label: "TẾT 2027", color: "#b794f4", width: 136 },
];

interface GradCache {
  skyKey: string;
  skyGrad: CanvasGradient;
  roadGrad: CanvasGradient;
  headlightGrad: CanvasGradient;
}
const gradCacheMap = new WeakMap<CanvasRenderingContext2D, GradCache>();

export function computeTrafficCamera(
  canvasWidth: number,
  canvasHeight: number,
  focusX: number
): TrafficCamera {
  const isLandscapePhone = canvasHeight <= 520 && canvasWidth > canvasHeight;
  const isCompactPortrait = canvasWidth < 540 && canvasHeight >= canvasWidth;
  const targetRoadHeight = isLandscapePhone
    ? Math.min(canvasHeight * 0.84, Math.max(220, canvasHeight - 62))
    : isCompactPortrait
      ? Math.min(canvasHeight * 0.62, Math.max(250, canvasHeight - 230))
      : Math.min(canvasHeight * 0.78, Math.max(260, canvasHeight - 134));
  const scale = targetRoadHeight / ROAD_HEIGHT;
  const visibleWorldWidth = canvasWidth / scale;
  const desired = focusX - visibleWorldWidth * (isLandscapePhone ? 0.28 : 0.34);
  const maxCameraX = Math.max(0, ROAD_LENGTH - visibleWorldWidth);
  const cameraX = Math.min(maxCameraX, Math.max(0, desired));
  const offsetY = isLandscapePhone
    ? Math.max(40, Math.round((canvasHeight - ROAD_HEIGHT * scale) * 0.62))
    : isCompactPortrait
      ? Math.max(132, Math.round((canvasHeight - ROAD_HEIGHT * scale) * 0.48))
      : Math.max(54, Math.round((canvasHeight - ROAD_HEIGHT * scale) * 0.54));
  return {
    cameraX,
    scale,
    offsetY,
    viewWidth: canvasWidth,
    viewHeight: canvasHeight,
  };
}

export function drawTrafficWorld(
  ctx: CanvasRenderingContext2D,
  cam: TrafficCamera,
  options: {
    nowMs: number;
    players: RenderTrafficPlayer[];
    selfId: string | null;
    npcs: NpcVehicle[];
    obstacles: RoadObstacle[];
    luckyItems: LuckyItem[];
    redLight: boolean;
    activeEvent: TrafficEventState | null;
    hornWaves: HornWave[];
    pickupPops: TrafficPickupPop[];
    photoSpots: Array<{ x: number; y: number }>;
    lowGraphics: boolean;
    isFinalFiveMin: boolean;
    isMidnight: boolean;
  }
): void {
  const { nowMs, lowGraphics, isFinalFiveMin, isMidnight } = options;

  // Deep Hanoi night sky behind the street (per-context cached gradients)
  const skyKey = `${cam.viewHeight}-${isFinalFiveMin ? 1 : 0}-${isMidnight ? 1 : 0}`;
  let cache = gradCacheMap.get(ctx);
  if (!cache || cache.skyKey !== skyKey) {
    const sg = ctx.createLinearGradient(0, 0, 0, cam.viewHeight);
    sg.addColorStop(0, isMidnight ? "#24112d" : "#110917");
    sg.addColorStop(0.32, isFinalFiveMin ? "#2d1633" : "#1f1024");
    sg.addColorStop(1, "#120914");

    const rg = ctx.createLinearGradient(0, ASPHALT_MIN_Y, 0, ASPHALT_MAX_Y);
    rg.addColorStop(0, "#1c1723");
    rg.addColorStop(0.5, "#241e2c");
    rg.addColorStop(1, "#19131f");

    const hg = ctx.createLinearGradient(0, 0, 44, 0);
    hg.addColorStop(0, "rgba(255, 240, 185, 0.34)");
    hg.addColorStop(0.6, "rgba(255, 232, 165, 0.10)");
    hg.addColorStop(1, "rgba(255, 232, 165, 0)");

    cache = { skyKey, skyGrad: sg, roadGrad: rg, headlightGrad: hg };
    gradCacheMap.set(ctx, cache);
  }
  const cachedHeadlightGrad = cache.headlightGrad;
  const cachedRoadGrad = cache.roadGrad;
  ctx.fillStyle = cache.skyGrad;
  ctx.fillRect(0, 0, cam.viewWidth, cam.viewHeight);

  // Distant Hanoi skyline silhouette behind shopfronts
  const skylineBottom = cam.offsetY + 6;
  ctx.fillStyle = "#190d1f";
  for (let i = 0; i < 26; i += 1) {
    const bx = (((i * 86 - cam.cameraX * 0.12) % (cam.viewWidth + 120)) + (cam.viewWidth + 120)) % (cam.viewWidth + 120) - 60;
    const bh = 28 + ((i * 37) % 44);
    const bw = 46 + ((i * 19) % 30);
    ctx.fillRect(bx, skylineBottom - bh, bw, bh + 12);
    if (!lowGraphics && i % 2 === 0) {
      ctx.fillStyle = "rgba(255, 214, 140, 0.24)";
      ctx.fillRect(bx + 8, skylineBottom - bh + 8, 5, 5);
      ctx.fillRect(bx + 18, skylineBottom - bh + 8, 5, 5);
      if (bh > 42) {
        ctx.fillRect(bx + 8, skylineBottom - bh + 20, 5, 5);
        ctx.fillRect(bx + 28, skylineBottom - bh + 20, 5, 5);
      }
      ctx.fillStyle = "#190d1f";
    }
  }

  // Subtle distant golden glow & fireworks toward Quảng trường giao thừa
  if (!lowGraphics) {
    const horizonGlow = ctx.createRadialGradient(
      cam.viewWidth * 0.88,
      Math.max(40, cam.offsetY - 12),
      20,
      cam.viewWidth * 0.88,
      Math.max(40, cam.offsetY - 12),
      cam.viewWidth * 0.42
    );
    horizonGlow.addColorStop(
      0,
      isMidnight ? "rgba(255, 214, 130, 0.34)" : "rgba(255, 194, 110, 0.18)"
    );
    horizonGlow.addColorStop(1, "rgba(255, 194, 110, 0)");
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, cam.viewWidth, cam.offsetY + 60);

    // Lightweight festive fireworks in the Hanoi sky above the shopfronts
    const burstCount = isMidnight ? 5 : isFinalFiveMin ? 3 : 2;
    const burstColors = ["#ffd18b", "#ff81ad", "#cba6ff", "#9fe5ff", "#fff0c9"];
    for (let b = 0; b < burstCount; b += 1) {
      const cycle = ((nowMs * 0.00055 + b * 0.37) % 1);
      if (cycle > 0.78) continue;
      const cx = cam.viewWidth * (0.2 + ((b * 0.23 + 0.55) % 0.72));
      const cy = Math.max(28, cam.offsetY * (0.35 + (b % 3) * 0.18));
      const maxR = (isMidnight ? 68 : 42) + (b % 2) * 14;
      const r = 8 + cycle * maxR;
      const rays = isMidnight ? 14 : 10;
      ctx.save();
      ctx.globalAlpha = (1 - cycle / 0.78) * (isMidnight ? 0.9 : 0.62);
      ctx.strokeStyle = burstColors[b % burstColors.length];
      ctx.lineWidth = 2;
      for (let k = 0; k < rays; k += 1) {
        const a = (k * Math.PI * 2) / rays + b * 0.3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.45, cy + Math.sin(a) * r * 0.45);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle twinkling skyline dots above the boulevard
    ctx.fillStyle = "rgba(255, 232, 180, 0.45)";
    for (let i = 0; i < 18; i += 1) {
      const bx =
        (((i * 97 - cam.cameraX * 0.15) % (cam.viewWidth + 80)) + (cam.viewWidth + 80)) %
          (cam.viewWidth + 80) -
        40;
      const by = Math.max(18, cam.offsetY - 18 - (i % 5) * 14);
      const blink = 0.4 + 0.6 * Math.abs(Math.sin(nowMs * 0.002 + i));
      ctx.globalAlpha = blink * 0.7;
      ctx.fillRect(bx, by, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  // Transform into scrolling Hanoi avenue world coordinates
  ctx.save();
  ctx.translate(-cam.cameraX * cam.scale, cam.offsetY);
  ctx.scale(cam.scale, cam.scale);

  const visibleLeft = cam.cameraX - 180;
  const visibleRight = cam.cameraX + cam.viewWidth / cam.scale + 180;

  // 1. Upper sidewalk + Hanoi shopfronts
  const pedBoost = options.activeEvent?.kind === "pedestrian_lane";
  ctx.fillStyle = pedBoost ? "#322638" : "#271929";
  ctx.fillRect(0, 0, ROAD_LENGTH, ASPHALT_MIN_Y);

  // Sidewalk highlight when pedestrian lane event is active
  if (pedBoost) {
    ctx.fillStyle = "rgba(110, 231, 183, 0.18)";
    ctx.fillRect(0, 46, ROAD_LENGTH, 54);
    ctx.fillRect(0, ASPHALT_MAX_Y + 6, ROAD_LENGTH, 62);
  }

  // Glowing Hanoi Old Quarter shopfronts along top edge
  let shopX = 20;
  let shopIdx = 0;
  while (shopX < ROAD_LENGTH - 80) {
    const sign = SHOP_SIGNS[shopIdx % SHOP_SIGNS.length];
    if (shopX + sign.width >= visibleLeft && shopX <= visibleRight) {
      const fw = sign.width - 8;
      // Facade & stepped roof cornice
      ctx.fillStyle = shopIdx % 2 === 0 ? "#281626" : "#301a2d";
      ctx.fillRect(shopX, -4, fw, 48);
      ctx.fillStyle = "#4c2f44";
      ctx.fillRect(shopX - 2, -6, fw + 4, 4);
      // Warm glowing shop window with mullions
      ctx.fillStyle = "rgba(255, 206, 128, 0.32)";
      ctx.fillRect(shopX + 10, 24, fw - 20, 17);
      ctx.fillStyle = "#2b1626";
      ctx.fillRect(shopX + fw / 2 - 1, 24, 2, 17);
      ctx.fillRect(shopX + 10, 32, fw - 20, 1.5);
      // Striped festive awning beneath signboard
      const stripes = 4;
      const stripeW = (fw - 16) / stripes;
      for (let s = 0; s < stripes; s += 1) {
        ctx.fillStyle = s % 2 === 0 ? sign.color : "#ffe8c2";
        ctx.fillRect(shopX + 8 + s * stripeW, 20, stripeW, 5);
      }
      // Signboard
      ctx.fillStyle = sign.color;
      ctx.beginPath();
      ctx.roundRect(shopX + 10, 2, fw - 20, 16, 4);
      ctx.fill();
      ctx.fillStyle = "#1d1016";
      ctx.font = "700 9.5px 'Be Vietnam Pro', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(sign.label, shopX + fw / 2, 13.5);
    }
    shopX += sign.width;
    shopIdx += 1;
  }

  // 2. Curb + Main 4-lane asphalt roadway
  ctx.fillStyle = "#5a3d4e";
  ctx.fillRect(0, ASPHALT_MIN_Y - 5, ROAD_LENGTH, 5);
  ctx.fillRect(0, ASPHALT_MAX_Y, ROAD_LENGTH, 5);

  ctx.fillStyle = cachedRoadGrad;
  ctx.fillRect(0, ASPHALT_MIN_Y, ROAD_LENGTH, ASPHALT_MAX_Y - ASPHALT_MIN_Y);

  // Fast clipped dashed lane lines using fillRect (avoids setLineDash churn)
  const dashStart = Math.max(0, Math.floor(visibleLeft / 48) * 48);
  const dashEnd = Math.min(ROAD_LENGTH, visibleRight);
  ctx.fillStyle = "rgba(255, 240, 205, 0.24)";
  for (let dx = dashStart; dx < dashEnd; dx += 48) {
    ctx.fillRect(dx, 159, 24, 2);
    ctx.fillRect(dx, 275, 24, 2);
  }
  // Golden center dashed divider
  ctx.fillStyle = "rgba(244, 185, 101, 0.56)";
  for (let dx = Math.max(0, Math.floor(visibleLeft / 52) * 52); dx < dashEnd; dx += 52) {
    ctx.fillRect(dx, 216, 30, 3);
  }

  // Road distance markers painted every 500m along the 6.6km boulevard
  ctx.fillStyle = "rgba(255, 224, 168, 0.34)";
  ctx.font = "700 14px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  for (let distX = 500; distX < TRAFFIC_FINISH_X - 240; distX += 500) {
    if (distX < visibleLeft || distX > visibleRight) continue;
    const rem = Math.max(0, Math.round(TRAFFIC_FINISH_X - distX));
    ctx.fillText(`→ CÒN ${rem}m`, distX, 193);
  }

  // Ground-level obstacles painted directly on asphalt (potholes, flood puddles, CSGT checkpoint zones)
  for (const obs of options.obstacles) {
    if (obs.x + obs.width < visibleLeft || obs.x - obs.width > visibleRight) continue;
    if (obs.kind === "pothole") {
      drawPothole(ctx, obs, nowMs);
    } else if (obs.kind === "flood_puddle") {
      drawFloodPuddle(ctx, obs, nowMs);
    } else if (obs.kind === "police_check") {
      drawPoliceZone(ctx, obs, nowMs);
    }
  }

  // 3. Lower sidewalk + Hanoi lakeside trees & lanterns
  ctx.fillStyle = pedBoost ? "#322638" : "#221524";
  ctx.fillRect(0, ASPHALT_MAX_Y + 5, ROAD_LENGTH, ROAD_HEIGHT - (ASPHALT_MAX_Y + 5));
  // Warm stone lakeside edge strip at bottom
  ctx.fillStyle = "#3c2838";
  ctx.fillRect(0, ROAD_HEIGHT - 8, ROAD_LENGTH, 8);

  // Decorative sidewalk paving lines
  ctx.fillStyle = "rgba(255, 218, 154, 0.08)";
  for (let px = Math.max(0, Math.floor(visibleLeft / 64) * 64); px < Math.min(ROAD_LENGTH, visibleRight); px += 64) {
    ctx.fillRect(px, 46, 1, ASPHALT_MIN_Y - 51);
    ctx.fillRect(px, BOTTOM_SIDEWALK_MIN_Y, 1, ROAD_HEIGHT - BOTTOM_SIDEWALK_MIN_Y - 8);
  }

  // Overhead sagging festive wire connecting lanterns along upper sidewalk
  ctx.strokeStyle = "rgba(255, 214, 140, 0.28)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let lx = 80; lx < ROAD_LENGTH - 140; lx += 140) {
    if (lx + 140 < visibleLeft || lx > visibleRight) continue;
    ctx.moveTo(lx, 44);
    ctx.quadraticCurveTo(lx + 70, 56, lx + 140, 44);
  }
  ctx.stroke();

  // Hanging festive lanterns + lush lakeside trees with fairy lights
  for (let lx = 80; lx < ROAD_LENGTH - 60; lx += 140) {
    if (lx < visibleLeft || lx > visibleRight) continue;
    const sway = Math.sin(nowMs * 0.002 + lx * 0.02) * 1.8;
    if (!lowGraphics) {
      ctx.fillStyle = isFinalFiveMin || isMidnight ? "rgba(255, 194, 110, 0.22)" : "rgba(255, 206, 130, 0.13)";
      ctx.beginPath();
      ctx.arc(lx + sway, 52, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lantern string & golden cap
    ctx.fillStyle = "#ffe3ab";
    ctx.fillRect(lx - 0.8 + sway * 0.4, 42, 1.6, 5);
    ctx.fillRect(lx - 3 + sway, 46, 6, 2);
    // Lantern body
    ctx.fillStyle = (lx / 140) % 2 === 0 ? "#e8544f" : "#f6b756";
    ctx.beginPath();
    ctx.ellipse(lx + sway, 53, 5.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Red tassel
    ctx.fillStyle = "#ffda9a";
    ctx.fillRect(lx - 0.8 + sway, 59, 1.6, 5);

    // Layered lakeside tree on lower edge
    ctx.fillStyle = "rgba(10, 4, 14, 0.45)";
    ctx.beginPath();
    ctx.ellipse(lx + 3, 426, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#143026";
    ctx.beginPath();
    ctx.arc(lx - 11, 415, 13, 0, Math.PI * 2);
    ctx.arc(lx + 11, 415, 13, 0, Math.PI * 2);
    ctx.arc(lx, 408, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1f4537";
    ctx.beginPath();
    ctx.arc(lx - 3, 406, 11, 0, Math.PI * 2);
    ctx.fill();
    // Warm fairy lights
    ctx.fillStyle = "#ffd98a";
    ctx.fillRect(lx - 9, 410, 2.5, 2.5);
    ctx.fillRect(lx + 2, 404, 2.5, 2.5);
    ctx.fillRect(lx + 8, 414, 2.5, 2.5);
  }

  // 4. Intersections, zebra crossings, traffic lights & countdown signs
  for (const ix of INTERSECTIONS) {
    if (ix < visibleLeft - 100 || ix > visibleRight + 100) continue;

    // Zebra crossing stripes
    ctx.fillStyle = "rgba(255, 245, 232, 0.5)";
    for (let sy = ASPHALT_MIN_Y + 8; sy < ASPHALT_MAX_Y - 12; sy += 22) {
      ctx.fillRect(ix - 18, sy, 36, 11);
    }

    // Traffic light housing on top curb
    const isRed = options.redLight;
    ctx.fillStyle = "#140e18";
    ctx.fillRect(ix - 10, 56, 20, 42);
    ctx.strokeStyle = "#ffd18b";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ix - 10, 56, 20, 42);

    ctx.fillStyle = isRed ? "#ff4d5a" : "#441e25";
    ctx.beginPath();
    ctx.arc(ix, 68, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = !isRed ? "#4ade80" : "#1b3b29";
    ctx.beginPath();
    ctx.arc(ix, 86, 6, 0, Math.PI * 2);
    ctx.fill();

    if (!lowGraphics) {
      ctx.fillStyle = isRed ? "rgba(255, 77, 90, 0.25)" : "rgba(74, 222, 128, 0.22)";
      ctx.beginPath();
      ctx.arc(ix, isRed ? 68 : 86, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Funny 60s badge during red_light_60s event
    if (isRed && options.activeEvent?.kind === "red_light_60s") {
      ctx.fillStyle = "#ff4d5a";
      ctx.beginPath();
      ctx.roundRect(ix - 18, 30, 36, 20, 6);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "700 11px 'Be Vietnam Pro', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("60s", ix, 44);
    }
  }

  // 5. Grand Finish Arch at Quảng trường giao thừa
  if (TRAFFIC_FINISH_X >= visibleLeft - 120) {
    // Festive finish carpet
    const carpetGrad = ctx.createLinearGradient(TRAFFIC_FINISH_X - 18, 0, ROAD_LENGTH, 0);
    carpetGrad.addColorStop(0, "rgba(244, 185, 101, 0.22)");
    carpetGrad.addColorStop(1, "rgba(255, 123, 165, 0.45)");
    ctx.fillStyle = carpetGrad;
    ctx.fillRect(TRAFFIC_FINISH_X - 18, ASPHALT_MIN_Y - 12, ROAD_LENGTH - (TRAFFIC_FINISH_X - 18), ASPHALT_MAX_Y - ASPHALT_MIN_Y + 24);

    // Checkered finish strip
    for (let cy = ASPHALT_MIN_Y; cy < ASPHALT_MAX_Y; cy += 16) {
      ctx.fillStyle = (cy / 16) % 2 === 0 ? "#fff3e5" : "#2b1620";
      ctx.fillRect(TRAFFIC_FINISH_X, cy, 8, 16);
      ctx.fillStyle = (cy / 16) % 2 === 0 ? "#2b1620" : "#f4b965";
      ctx.fillRect(TRAFFIC_FINISH_X + 8, cy, 8, 16);
    }

    // Golden Arch pillars & banner
    ctx.fillStyle = "#f4b965";
    ctx.fillRect(TRAFFIC_FINISH_X - 4, 30, 14, ASPHALT_MAX_Y + 20);
    ctx.fillStyle = "#3a1b2e";
    ctx.strokeStyle = "#ffe3ab";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(TRAFFIC_FINISH_X - 96, 8, 174, 34, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffe3ab";
    ctx.font = "700 11.5px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("QUẢNG TRƯỜNG 2027 →", TRAFFIC_FINISH_X - 9, 29);
  }

  // 6. Lucky collectible items
  for (const item of options.luckyItems) {
    if (item.x < visibleLeft || item.x > visibleRight) continue;
    drawLuckyItem(ctx, item, nowMs, lowGraphics);
  }

  // 7. Depth-sorted NPCs, selfie pedestrians, and players
  type DrawEntry = { y: number; draw: () => void };
  const entries: DrawEntry[] = [];

  for (const npc of options.npcs) {
    if (npc.x < visibleLeft || npc.x > visibleRight) continue;
    entries.push({
      y: npc.y,
      draw: () => drawNpcVehicle(ctx, npc, nowMs, lowGraphics, cachedHeadlightGrad),
    });
  }

  for (const spot of options.photoSpots) {
    if (spot.x < visibleLeft || spot.x > visibleRight) continue;
    entries.push({
      y: spot.y,
      draw: () => drawPhotoNpc(ctx, spot.x, spot.y, nowMs),
    });
  }

  for (const obs of options.obstacles) {
    if (obs.x + obs.width < visibleLeft || obs.x - obs.width > visibleRight) continue;
    if (obs.kind === "broken_car") {
      entries.push({
        y: obs.y,
        draw: () => drawBrokenCar(ctx, obs, nowMs),
      });
    } else if (obs.kind === "police_check") {
      entries.push({
        y: obs.y - 4,
        draw: () => drawPoliceOfficer(ctx, obs, nowMs),
      });
    } else if (obs.kind === "construction") {
      entries.push({
        y: obs.y,
        draw: () => drawConstructionBarrier(ctx, obs, nowMs),
      });
    }
  }

  for (const p of options.players) {
    entries.push({
      y: p.renderY,
      draw: () => drawPlayerVehicle(ctx, p, p.id === options.selfId, nowMs, lowGraphics, cachedHeadlightGrad),
    });
  }

  entries.sort((a, b) => a.y - b.y);
  for (const e of entries) e.draw();

  // 8. Horn soundwave rings
  for (const wave of options.hornWaves) {
    const age = (nowMs - wave.startedAt) / 700;
    if (age < 0 || age >= 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - age;
    ctx.strokeStyle = "#ffda9a";
    ctx.lineWidth = 2.4 * (1 - age * 0.5);
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, 18 + age * 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffe9ad";
    ctx.font = "700 11px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(25, 13, 25, 0.85)";
    ctx.strokeText(wave.label, wave.x + 30, wave.y - 16 - age * 14);
    ctx.fillText(wave.label, wave.x + 30, wave.y - 16 - age * 14);
    ctx.restore();
  }

  // 9. Lucky item & obstacle warning popups
  for (const pop of options.pickupPops) {
    const age = (nowMs - pop.startedAt) / 1050;
    if (age < 0 || age >= 1) continue;
    ctx.save();
    ctx.globalAlpha = 1 - Math.max(0, (age - 0.55) / 0.45);
    ctx.font = "700 12px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = "rgba(20, 10, 22, 0.9)";
    ctx.strokeText(pop.label, pop.x, pop.y - 24 - age * 28);
    ctx.fillStyle = "#fff0c9";
    ctx.fillText(pop.label, pop.x, pop.y - 24 - age * 28);
    ctx.restore();
  }

  ctx.restore();
}

function drawLuckyItem(
  ctx: CanvasRenderingContext2D,
  item: LuckyItem,
  nowMs: number,
  lowGraphics: boolean
): void {
  const bob = Math.sin(nowMs * 0.005 + item.x * 0.04) * 3.5;
  const heroId = heroIdFromLuckyKind(item.kind);

  ctx.save();
  ctx.translate(item.x, item.y + bob);

  if (heroId) {
    const hero = HERO_CARDS[heroId];
    const pulse = 0.85 + 0.15 * Math.sin(nowMs * 0.008 + item.x * 0.05);

    // Radiant rotating aura behind hero card
    if (!lowGraphics) {
      ctx.save();
      ctx.globalAlpha = 0.34 * pulse;
      ctx.fillStyle = hero.auraColor;
      ctx.beginPath();
      ctx.arc(0, 0, 23 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting golden sparks
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#ffe599";
      for (let i = 0; i < 3; i += 1) {
        const a = nowMs * 0.004 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 18, Math.sin(a) * 14, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Ornate Three Kingdoms collectible card body
    ctx.fillStyle = "#1d1020";
    ctx.strokeStyle = "#ffd670";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, -16, 24, 30, 4);
    ctx.fill();
    ctx.stroke();

    // Inner hero banner color panel
    ctx.fillStyle = hero.primaryColor;
    ctx.beginPath();
    ctx.roundRect(-9.5, -13.5, 19, 17, 2.5);
    ctx.fill();

    // Miniature weapon emblem inside card (flaming phóng lợn for Trẻ Trâu, spear for Three Kingdoms)
    if (heroId === "tre_trau") {
      // Flame crest inside card
      ctx.fillStyle = "#ff9f1c";
      ctx.beginPath();
      ctx.moveTo(0, -12.5);
      ctx.quadraticCurveTo(6, -6, 3.5, 1.5);
      ctx.quadraticCurveTo(0, -2, -3.5, 1.5);
      ctx.quadraticCurveTo(-6, -6, 0, -12.5);
      ctx.closePath();
      ctx.fill();
      // Diagonal steel pipe + blade (phóng lợn)
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, 2);
      ctx.lineTo(4.5, -9.5);
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(3, -10.5);
      ctx.lineTo(8.5, -13);
      ctx.lineTo(6, -7.5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = hero.accentColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, 1);
      ctx.lineTo(6, -11);
      ctx.stroke();
      ctx.fillStyle = "#fff8dc";
      ctx.beginPath();
      ctx.moveTo(7.5, -12.5);
      ctx.lineTo(3, -10.5);
      ctx.lineTo(5.5, -8);
      ctx.closePath();
      ctx.fill();
    }

    // Card emblem at bottom
    ctx.fillStyle = heroId === "tre_trau" ? "#ff9f1c" : "#ffd670";
    ctx.font = "800 7px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(heroId === "tre_trau" ? "🔥 🔥 🔥" : "★ ★ ★", 0, 11);

    // Floating crisp hero card label above card
    ctx.font = "800 8.5px 'Be Vietnam Pro', system-ui, sans-serif";
    const textW = ctx.measureText(hero.shortLabel).width + 10;
    ctx.fillStyle = "rgba(24, 11, 24, 0.92)";
    ctx.strokeStyle = hero.accentColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-textW / 2, -32, textW, 13, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff5d6";
    ctx.fillText(hero.shortLabel, 0, -22.5);

    ctx.restore();
    return;
  }

  if (!lowGraphics) {
    ctx.fillStyle =
      item.kind === "lixi"
        ? "rgba(232, 84, 79, 0.28)"
        : item.kind === "clover"
          ? "rgba(74, 222, 128, 0.26)"
          : "rgba(255, 214, 130, 0.3)";
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
  }

  if (item.kind === "lixi") {
    ctx.fillStyle = "#e8544f";
    ctx.beginPath();
    ctx.roundRect(-8, -10, 16, 20, 3);
    ctx.fill();
    ctx.fillStyle = "#ffd18b";
    ctx.fillRect(-8, -3, 16, 3.5);
    ctx.beginPath();
    ctx.arc(0, -1, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === "clover") {
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.arc(-4, -4, 4.5, 0, Math.PI * 2);
    ctx.arc(4, -4, 4.5, 0, Math.PI * 2);
    ctx.arc(-4, 4, 4.5, 0, Math.PI * 2);
    ctx.arc(4, 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#dcfce7";
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#d94545";
    ctx.fillRect(-6, -8, 5, 16);
    ctx.fillStyle = "#f4b965";
    ctx.fillRect(1, -10, 5, 18);
    ctx.fillStyle = "#fff4c9";
    ctx.beginPath();
    ctx.arc(3.5, -12, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawNpcVehicle(
  ctx: CanvasRenderingContext2D,
  npc: NpcVehicle,
  nowMs: number,
  lowGraphics: boolean,
  headlightGrad: CanvasGradient
): void {
  ctx.save();
  ctx.translate(npc.x, npc.y);

  // Ground shadow
  ctx.fillStyle = "rgba(8, 3, 12, 0.46)";
  ctx.beginPath();
  ctx.ellipse(0, npc.height * 0.45, npc.width * 0.52, npc.height * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  if (npc.kind === "bus") {
    ctx.fillStyle = "#c9383c";
    ctx.beginPath();
    ctx.roundRect(-44, -18, 88, 30, 6);
    ctx.fill();
    ctx.fillStyle = "#f4b965";
    ctx.fillRect(-44, 0, 88, 5);
    ctx.fillStyle = "rgba(210, 240, 255, 0.72)";
    for (let wx = -36; wx <= 22; wx += 18) {
      ctx.fillRect(wx, -13, 14, 10);
    }
    ctx.fillStyle = "#ffe9ad";
    ctx.font = "700 8px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BUÝT 2027", 0, 10);
  } else if (npc.kind === "car") {
    ctx.fillStyle = npc.color;
    ctx.beginPath();
    ctx.roundRect(-27, -13, 54, 22, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(215, 242, 255, 0.72)";
    ctx.beginPath();
    ctx.roundRect(-14, -19, 28, 12, 5);
    ctx.fill();
    // Headlights
    ctx.fillStyle = "#fff5c2";
    ctx.fillRect(24, -8, 4, 5);
    ctx.fillRect(24, 1, 4, 5);
    // Taillights
    ctx.fillStyle = "#ff4d5a";
    ctx.fillRect(-28, -8, 3, 5);
    ctx.fillRect(-28, 1, 3, 5);
  } else {
    // NPC motorbike
    ctx.fillStyle = "#2b1c26";
    ctx.fillRect(-13, -2, 8, 5);
    ctx.fillRect(6, -2, 8, 5);
    ctx.fillStyle = npc.color;
    ctx.beginPath();
    ctx.roundRect(-11, -8, 22, 10, 4);
    ctx.fill();
    ctx.fillStyle = "#fde6cf";
    ctx.beginPath();
    ctx.arc(-2, -14, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff5c2";
    ctx.fillRect(10, -6, 3, 4);
  }

  // Soft fading headlight glow beam
  if (!lowGraphics) {
    ctx.save();
    ctx.translate(npc.width * 0.45, -2);
    ctx.fillStyle = headlightGrad;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(42, -16);
    ctx.lineTo(42, 16);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Hazard blink if stalled
  if (npc.stalled && Math.floor(nowMs / 350) % 2 === 0) {
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(0, -24, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2b1620";
    ctx.font = "700 8.5px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", 0, -21);
  }

  ctx.restore();
}

function drawPhotoNpc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  nowMs: number
): void {
  const flash = Math.sin(nowMs * 0.012 + x) > 0.86;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(8, 3, 12, 0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 6, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ff7ba5";
  ctx.beginPath();
  ctx.roundRect(-8, -18, 16, 20, 6);
  ctx.fill();
  ctx.fillStyle = "#fde6cf";
  ctx.beginPath();
  ctx.arc(0, -25, 7.5, 0, Math.PI * 2);
  ctx.fill();
  // Selfie phone
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(10, -28, 5, 8);
  if (flash) {
    ctx.fillStyle = "rgba(255, 255, 230, 0.85)";
    ctx.beginPath();
    ctx.arc(14, -24, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayerVehicle(
  ctx: CanvasRenderingContext2D,
  player: RenderTrafficPlayer,
  isSelf: boolean,
  nowMs: number,
  lowGraphics: boolean,
  headlightGrad: CanvasGradient
): void {
  const isArrested = Boolean(player.arrestedLocalUntil && nowMs < player.arrestedLocalUntil);
  const arrestRemainingMs =
    isArrested && player.arrestedLocalUntil ? Math.max(0, player.arrestedLocalUntil - nowMs) : 0;
  const activeHeroId: HeroId | null =
    !isArrested && player.heroId && player.heroLocalUntil && nowMs < player.heroLocalUntil
      ? player.heroId
      : null;
  const heroMeta = activeHeroId ? HERO_CARDS[activeHeroId] : null;
  const heroRemainingMs = activeHeroId && player.heroLocalUntil ? Math.max(0, player.heroLocalUntil - nowMs) : 0;

  const meta = getColorMeta(player.color);
  const bumpJolt = isArrested
    ? Math.sin(nowMs * 0.045) * 1.4
    : activeHeroId === "tre_trau"
      ? (player.moving ? Math.sin(nowMs * 0.06) * 1.6 : Math.sin(nowMs * 0.04) * 0.9)
      : activeHeroId
        ? Math.sin(nowMs * 0.026) * 2.8
        : player.slowedKind === "pothole"
          ? Math.sin(nowMs * 0.055) * 4.2
          : player.moving
            ? Math.sin(nowMs * 0.018 + player.x * 0.04) * 2.2
            : 0;
  const dir = player.facing === "left" ? -1 : 1;

  ctx.save();
  ctx.translate(player.renderX, player.renderY);

  // Grounded highlight ring directly beneath hooves/tires/feet
  if (isArrested) {
    const sirenRed = Math.floor(nowMs / 170) % 2 === 0;
    ctx.fillStyle = sirenRed ? "rgba(239, 68, 68, 0.28)" : "rgba(59, 130, 246, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 10, 32, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sirenRed ? "#f87171" : "#60a5fa";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 10, 30, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (heroMeta) {
    const pulse = 0.78 + 0.22 * Math.sin(nowMs * 0.012);
    ctx.fillStyle = heroMeta.auraColor;
    ctx.globalAlpha = (activeHeroId === "tre_trau" ? 0.3 : 0.22) * pulse;
    ctx.beginPath();
    ctx.ellipse(0, 11, 38 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = heroMeta.accentColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 11, 34, 9.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (isSelf) {
    ctx.strokeStyle = player.slowedKind
      ? "rgba(251, 146, 60, 0.95)"
      : "rgba(255, 218, 154, 0.92)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 10, player.vehicle === "car" ? 34 : 22, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.scale(dir, 1);
  ctx.translate(0, bumpJolt);

  if (activeHeroId === "tre_trau") {
    const seed = player.id.charCodeAt(0) * 197 + (player.id.charCodeAt(player.id.length - 1) || 0) * 73;
    drawTreTrauRider(ctx, player.moving, nowMs, lowGraphics, seed);
  } else if (heroMeta) {
    drawMountedHero(ctx, heroMeta.id, player.moving, nowMs, lowGraphics);
  } else if (player.vehicle === "car") {
    // Player car soft headlight cone
    if (!lowGraphics) {
      ctx.save();
      ctx.translate(26, -1);
      ctx.fillStyle = headlightGrad;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(48, -18);
      ctx.lineTo(48, 18);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = meta.hex;
    ctx.beginPath();
    ctx.roundRect(-28, -14, 56, 24, 8);
    ctx.fill();
    ctx.strokeStyle = meta.trim;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(220, 246, 255, 0.85)";
    ctx.beginPath();
    ctx.roundRect(-14, -22, 28, 13, 5);
    ctx.fill();
    // Wheels
    ctx.fillStyle = "#191019";
    ctx.beginPath();
    ctx.arc(-16, 10, 5.5, 0, Math.PI * 2);
    ctx.arc(16, 10, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Lights
    ctx.fillStyle = "#fff8d6";
    ctx.fillRect(25, -8, 4, 6);
    ctx.fillStyle = "#ff4d5a";
    ctx.fillRect(-29, -8, 4, 6);
  } else if (player.vehicle === "motorbike") {
    // Soft scooter headlight beam
    if (!lowGraphics) {
      ctx.save();
      ctx.translate(14, -6);
      ctx.fillStyle = headlightGrad;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(36, -12);
      ctx.lineTo(36, 12);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Scooter tires + body
    ctx.fillStyle = "#180f1a";
    ctx.beginPath();
    ctx.arc(-12, 7, 5.5, 0, Math.PI * 2);
    ctx.arc(12, 7, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = meta.hex;
    ctx.beginPath();
    ctx.roundRect(-15, -4, 30, 11, 5);
    ctx.fill();
    ctx.fillStyle = meta.trim;
    ctx.fillRect(6, -14, 4, 12);
    ctx.fillStyle = "#fff8d6";
    ctx.fillRect(12, -9, 3, 4);
    // Rider seated naturally on scooter
    ctx.fillStyle = meta.hex;
    ctx.beginPath();
    ctx.roundRect(-9, -20, 16, 16, 6);
    ctx.fill();
    drawHeadAndAccessory(ctx, -1, -28, player.accessory);
  } else if (player.vehicle === "bicycle") {
    ctx.strokeStyle = meta.hex;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-11, 7, 6, 0, Math.PI * 2);
    ctx.arc(11, 7, 6, 0, Math.PI * 2);
    ctx.moveTo(-11, 7);
    ctx.lineTo(0, -2);
    ctx.lineTo(11, 7);
    ctx.moveTo(0, -2);
    ctx.lineTo(7, -12);
    ctx.stroke();
    // Rider
    ctx.fillStyle = meta.hex;
    ctx.beginPath();
    ctx.roundRect(-8, -20, 14, 16, 6);
    ctx.fill();
    drawHeadAndAccessory(ctx, -1, -27, player.accessory);
  } else {
    // Walking avatar
    const swing = player.moving ? Math.sin(nowMs * 0.018) * 5 : 0;
    ctx.fillStyle = "#2b1929";
    ctx.fillRect(-6 + swing * 0.4, 0, 5, 9);
    ctx.fillRect(1 - swing * 0.4, 0, 5, 9);
    ctx.fillStyle = meta.hex;
    ctx.beginPath();
    ctx.roundRect(-9, -18, 18, 19, 7);
    ctx.fill();
    ctx.fillStyle = meta.trim;
    ctx.fillRect(-1.5, -16, 3, 14);
    drawHeadAndAccessory(ctx, 0, -26, player.accessory);
  }

  ctx.restore();

  // Police chains & flashing siren overlay when arrested by CSGT!
  if (isArrested) {
    drawArrestChainsOverlay(ctx, nowMs);
  }

  // Nameplate below player (arrested / hero-styled badge + timer bar!)
  ctx.font = "700 10.5px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  const heroSec = Math.ceil(heroRemainingMs / 1000);
  const arrestSec = Math.ceil(arrestRemainingMs / 1000);
  const label = isArrested
    ? `🔒 BỊ CSGT XÍCH · ${player.name} (${arrestSec}s)`
    : heroMeta
      ? `${heroMeta.id === "tre_trau" ? "🔥 " : ""}${heroMeta.name} · ${player.name} (${heroSec}s)`
      : isSelf
        ? `${player.name} (bạn)`
        : player.name;
  const pillW = ctx.measureText(label).width + 14;
  ctx.fillStyle = isArrested
    ? "rgba(30, 12, 34, 0.96)"
    : heroMeta
      ? "rgba(38, 14, 24, 0.94)"
      : isSelf
        ? "rgba(255, 218, 154, 0.94)"
        : "rgba(26, 14, 28, 0.86)";
  ctx.beginPath();
  ctx.roundRect(-pillW / 2, 17, pillW, 18, 9);
  ctx.fill();
  if (isArrested) {
    ctx.strokeStyle = Math.floor(nowMs / 180) % 2 === 0 ? "#ef4444" : "#3b82f6";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (heroMeta) {
    ctx.strokeStyle = heroMeta.accentColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.fillStyle = isArrested ? "#fecaca" : heroMeta ? "#ffe9ad" : isSelf ? "#2b1620" : "#fff3e5";
  ctx.fillText(label, 0, 29.5);

  if (isArrested) {
    const ratio = Math.min(1, arrestRemainingMs / HERO_ARREST_DURATION_MS);
    const barW = Math.max(46, pillW - 10);
    ctx.fillStyle = "rgba(18, 8, 18, 0.85)";
    ctx.fillRect(-barW / 2, 37, barW, 3.5);
    ctx.fillStyle = Math.floor(nowMs / 180) % 2 === 0 ? "#ef4444" : "#60a5fa";
    ctx.fillRect(-barW / 2, 37, barW * ratio, 3.5);
  } else if (heroMeta) {
    const ratio = Math.min(1, heroRemainingMs / HERO_TRANSFORM_DURATION_MS);
    const barW = Math.max(46, pillW - 10);
    ctx.fillStyle = "rgba(18, 8, 18, 0.8)";
    ctx.fillRect(-barW / 2, 37, barW, 3.5);
    ctx.fillStyle = heroMeta.accentColor;
    ctx.fillRect(-barW / 2, 37, barW * ratio, 3.5);
  }

  // Floating emoji reaction (shifts right when chat bubble is also showing)
  const bubbleY = heroMeta ? -98 : -78;
  const hasChat = Boolean(player.chatText && nowMs - player.chatAt < CHAT_BUBBLE_DURATION_MS);
  if (player.emojiText && nowMs - player.emojiAt < 2600) {
    const eAge = (nowMs - player.emojiAt) / 2600;
    ctx.save();
    ctx.globalAlpha = 1 - Math.max(0, (eAge - 0.65) / 0.35);
    ctx.font = "22px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(player.emojiText, hasChat ? 26 : 0, (heroMeta ? -66 : -48) - eAge * 18);
    ctx.restore();
  }

  // Floating chat bubble (hero chat gets golden border & wider readable pill!)
  if (hasChat && player.chatText) {
    const remaining = CHAT_BUBBLE_DURATION_MS - (nowMs - player.chatAt);
    const alpha = Math.min(1, remaining / 600);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = heroMeta
      ? "600 11.5px 'Be Vietnam Pro', system-ui, sans-serif"
      : "500 11.5px 'Be Vietnam Pro', system-ui, sans-serif";
    const maxBubbleW = heroMeta ? 245 : 190;
    const text =
      player.chatText.length > 62 ? `${player.chatText.slice(0, 61)}…` : player.chatText;
    const measured = Math.min(maxBubbleW, ctx.measureText(text).width + 20);
    ctx.fillStyle = heroMeta ? "rgba(255, 248, 224, 0.98)" : "rgba(255, 245, 232, 0.96)";
    ctx.beginPath();
    ctx.roundRect(-measured / 2, bubbleY, measured, 25, 10);
    ctx.fill();
    if (heroMeta) {
      ctx.strokeStyle = heroMeta.accentColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.fillStyle = "#2b1620";
    ctx.textAlign = "center";
    ctx.fillText(text, 0, bubbleY + 16.5, maxBubbleW - 14);
    ctx.restore();
  }

  ctx.restore();
}

function drawMountedHero(
  ctx: CanvasRenderingContext2D,
  heroId: HeroId,
  moving: boolean,
  nowMs: number,
  lowGraphics: boolean
): void {
  const hero = HERO_CARDS[heroId];
  const gallop = nowMs * (moving ? 0.028 : 0.012);
  const legA = Math.sin(gallop) * 10;
  const legB = Math.sin(gallop + Math.PI) * 10;
  const spearThrust = Math.sin(nowMs * 0.02) * 3.5;

  // Fiery / radiant speed lines & hoof sparks streaming behind the warhorse
  if (!lowGraphics) {
    ctx.save();
    for (let s = 0; s < 4; s += 1) {
      const p = ((nowMs * 0.004 + s * 0.27) % 1);
      const sx = -26 - p * 34;
      const sy = -14 + s * 8 + Math.sin(nowMs * 0.01 + s) * 2;
      ctx.strokeStyle = s % 2 === 0 ? hero.auraColor : hero.accentColor;
      ctx.globalAlpha = (1 - p) * 0.65;
      ctx.lineWidth = 2.2 - p * 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 14, sy);
      ctx.stroke();
    }
    // Hoof dust / fire sparks
    for (let k = 0; k < 3; k += 1) {
      const t = ((nowMs * 0.005 + k * 0.35) % 1);
      ctx.fillStyle = k % 2 === 0 ? hero.accentColor : hero.auraColor;
      ctx.globalAlpha = (1 - t) * 0.75;
      ctx.beginPath();
      ctx.arc(-18 - t * 26, 9 - t * 7, 2.6 * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- GALLOPING WARHORSE ---
  // Flowing horse tail
  const tailWave = Math.sin(nowMs * 0.018) * 5;
  ctx.strokeStyle = hero.horseManeColor;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-20, -11);
  ctx.quadraticCurveTo(-32, -13 + tailWave * 0.6, -38, -4 + tailWave);
  ctx.stroke();

  // Far-side galloping legs
  ctx.strokeStyle = "#18101c";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-13, -3);
  ctx.lineTo(-17 + legB * 0.65, 9);
  ctx.moveTo(13, -3);
  ctx.lineTo(17 + legA * 0.65, 9);
  ctx.stroke();

  // Horse muscular torso
  ctx.fillStyle = hero.horseColor;
  ctx.beginPath();
  ctx.roundRect(-22, -16, 40, 17, 8);
  ctx.fill();

  // Ornate armored saddlecloth (yên ngựa chiến)
  ctx.fillStyle = hero.primaryColor;
  ctx.strokeStyle = hero.accentColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-12, -17, 20, 14, 4);
  ctx.fill();
  ctx.stroke();

  // Near-side galloping legs + hooves
  ctx.strokeStyle = hero.horseColor;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-14, -2);
  ctx.lineTo(-16 + legA * 0.75, 10);
  ctx.moveTo(12, -2);
  ctx.lineTo(18 + legB * 0.75, 10);
  ctx.stroke();
  ctx.fillStyle = "#140c16";
  ctx.beginPath();
  ctx.arc(-16 + legA * 0.75, 10.5, 2.5, 0, Math.PI * 2);
  ctx.arc(18 + legB * 0.75, 10.5, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Arched horse neck & head
  const headNod = Math.sin(gallop) * 1.8;
  ctx.fillStyle = hero.horseColor;
  ctx.beginPath();
  ctx.moveTo(10, -14);
  ctx.lineTo(22, -28 + headNod);
  ctx.lineTo(31, -24 + headNod);
  ctx.lineTo(34, -18 + headNod);
  ctx.lineTo(27, -15 + headNod);
  ctx.lineTo(18, -5);
  ctx.closePath();
  ctx.fill();

  // Horse ears & flowing mane
  ctx.fillStyle = hero.horseColor;
  ctx.beginPath();
  ctx.moveTo(22, -28 + headNod);
  ctx.lineTo(25, -34 + headNod);
  ctx.lineTo(27, -27 + headNod);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = hero.horseManeColor;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(21, -28 + headNod);
  ctx.quadraticCurveTo(13, -24, 10, -14);
  ctx.stroke();

  // Golden bridle & fiery horse eye
  ctx.strokeStyle = hero.accentColor;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(31, -20 + headNod);
  ctx.lineTo(23, -24 + headNod);
  ctx.lineTo(8, -22);
  ctx.stroke();
  ctx.fillStyle = "#ffe599";
  ctx.beginPath();
  ctx.arc(26.5, -23 + headNod, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // --- MOUNTED THREE KINGDOMS GENERAL ---
  // Flowing battle cape billowing behind the general
  const capeWave = Math.sin(nowMs * 0.022) * 5;
  ctx.fillStyle =
    heroId === "trieu_van"
      ? "#f1f5f9"
      : heroId === "quan_vu"
        ? "#166534"
        : heroId === "truong_phi"
          ? "#451a03"
          : "#b91c1c";
  ctx.beginPath();
  ctx.moveTo(-6, -33);
  ctx.quadraticCurveTo(-24, -34 + capeWave * 0.5, -36, -22 + capeWave);
  ctx.lineTo(-27, -14 + capeWave * 0.6);
  ctx.lineTo(-4, -18);
  ctx.closePath();
  ctx.fill();

  // General armored torso & golden pauldrons
  ctx.fillStyle = hero.primaryColor;
  ctx.strokeStyle = hero.accentColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-10, -35, 18, 20, 6);
  ctx.fill();
  ctx.stroke();
  // Chest plate emblem
  ctx.fillStyle = hero.accentColor;
  ctx.beginPath();
  ctx.arc(0, -26, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // General Head & Iconic Headgear / Beard
  const headX = 0;
  const headY = -43;
  ctx.fillStyle = heroId === "quan_vu" ? "#e06d53" : heroId === "truong_phi" ? "#c68b59" : "#fde6cf";
  ctx.beginPath();
  ctx.arc(headX, headY, 8.2, 0, Math.PI * 2);
  ctx.fill();

  // Determined warrior eye
  ctx.fillStyle = "#1c1018";
  ctx.beginPath();
  ctx.arc(headX + 3.4, headY - 0.5, 1.4, 0, Math.PI * 2);
  ctx.fill();

  if (heroId === "lu_bo") {
    // Golden Imperial Coronet + TWO iconic sweeping pheasant feathers (Trĩ Vĩ Quan!)
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.roundRect(headX - 7, headY - 12, 14, 6, 2);
    ctx.fill();
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(headX + 1, headY - 12, 2.5, 0, Math.PI * 2);
    ctx.fill();

    const featherWave = Math.sin(nowMs * 0.016) * 4.5;
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(headX - 1, headY - 13);
    ctx.bezierCurveTo(headX - 16, headY - 30 + featherWave, headX - 30, headY - 26 - featherWave, headX - 40, headY - 16 + featherWave);
    ctx.moveTo(headX + 1, headY - 13);
    ctx.bezierCurveTo(headX - 12, headY - 34 - featherWave, headX - 24, headY - 32 + featherWave, headX - 35, headY - 24 - featherWave);
    ctx.stroke();
    // Red-gold feather tips
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(headX - 40, headY - 16 + featherWave, 2.4, 0, Math.PI * 2);
    ctx.arc(headX - 35, headY - 24 - featherWave, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (heroId === "trieu_van") {
    // Gleaming Silver Helmet + fluttering white-cyan dragon plume
    ctx.fillStyle = "#e2e8f0";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(headX, headY - 2, 8.8, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const plumeWave = Math.sin(nowMs * 0.018) * 3.5;
    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(headX - 1, headY - 11);
    ctx.quadraticCurveTo(headX - 16, headY - 18 + plumeWave, headX - 26, headY - 10 + plumeWave);
    ctx.stroke();
  } else if (heroId === "quan_vu") {
    // Emerald warrior cap + iconic long flowing black beard!
    ctx.fillStyle = "#15803d";
    ctx.beginPath();
    ctx.roundRect(headX - 8, headY - 12, 16, 7, 3);
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.fillRect(headX - 8, headY - 6.5, 16, 2);
    // Long flowing beard
    const beardWave = Math.sin(nowMs * 0.014) * 3;
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(headX + 3, headY + 6);
    ctx.quadraticCurveTo(headX + 1, headY + 16, headX - 6 + beardWave, headY + 22);
    ctx.stroke();
  } else {
    // Trương Phi: warrior headband + fierce spiky black beard
    ctx.fillStyle = "#1c1917";
    ctx.beginPath();
    ctx.arc(headX, headY - 2, 8.6, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(headX - 8, headY - 6, 16, 2.8);
    // Wild bristled beard
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.moveTo(headX - 2, headY + 4);
    ctx.lineTo(headX + 9, headY + 5);
    ctx.lineTo(headX + 5, headY + 13);
    ctx.lineTo(headX - 1, headY + 11);
    ctx.closePath();
    ctx.fill();
  }

  // --- ICONIC LONG SPEAR / HALBERD / GLAIVE HELD IN HAND ---
  ctx.save();
  ctx.translate(4 + spearThrust, -26);
  ctx.rotate(-0.14 + Math.sin(gallop) * 0.04);

  // Polearm shaft
  ctx.strokeStyle = heroId === "trieu_van" ? "#cbd5e1" : "#b45309";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-24, 5);
  ctx.lineTo(44, -6);
  ctx.stroke();

  // Fluttering crimson/white weapon tassel below blade
  const tasselWave = Math.sin(nowMs * 0.025) * 4;
  ctx.strokeStyle = heroId === "trieu_van" ? "#e0f2fe" : "#ef4444";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(38, -5);
  ctx.quadraticCurveTo(33, 3 + tasselWave * 0.4, 28, 7 + tasselWave);
  ctx.stroke();

  if (heroId === "lu_bo") {
    // Phương Thiên Họa Kích (double crescent halberd blade + gleaming spearhead)
    ctx.fillStyle = "#fef08a";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.2;
    // Main spear tip
    ctx.beginPath();
    ctx.moveTo(43, -6);
    ctx.lineTo(60, -9);
    ctx.lineTo(44, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Iconic crescent side-blades
    ctx.beginPath();
    ctx.arc(43, -12, 7.5, 0.2, Math.PI - 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(44, 0, 7, Math.PI + 0.1, Math.PI * 2 - 0.2);
    ctx.stroke();
  } else if (heroId === "trieu_van") {
    // Long Đảm Ngân Thương (gleaming silver dragon spear + glowing cyan energy tip!)
    if (!lowGraphics) {
      ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
      ctx.beginPath();
      ctx.ellipse(52, -7.5, 13, 5.5, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(41, -9);
    ctx.lineTo(63, -9.5);
    ctx.lineTo(42, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (heroId === "quan_vu") {
    // Thanh Long Yển Nguyệt Đao (wide sweeping crescent glaive blade!)
    ctx.fillStyle = "#d1fae5";
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(39, -5);
    ctx.quadraticCurveTo(51, -18, 62, -9);
    ctx.quadraticCurveTo(52, 2, 40, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Trượng Bát Xà Mâu (wavy zig-zag serpent spear blade!)
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(42, -5.5);
    ctx.lineTo(47, -9);
    ctx.lineTo(52, -4);
    ctx.lineTo(57, -9.5);
    ctx.lineTo(63, -7);
    ctx.stroke();
  }

  // Hero gripping gauntlet
  ctx.fillStyle = hero.accentColor;
  ctx.beginPath();
  ctx.arc(0, 1, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawWheelFlame(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  nowMs: number,
  intensity: number
): void {
  const flicker = Math.sin(nowMs * 0.04 + cx * 0.3) * 2.2;
  // Outer red-orange blaze wrapping tire
  ctx.fillStyle = "rgba(255, 69, 0, 0.88)";
  ctx.beginPath();
  ctx.moveTo(cx + radius * 0.7, cy + radius * 0.4);
  ctx.quadraticCurveTo(cx - radius * 0.4, cy - radius * 1.45 - flicker, cx - radius * 1.9 - intensity * 8, cy - radius * 0.3 + flicker * 0.4);
  ctx.quadraticCurveTo(cx - radius * 1.1, cy + radius * 0.65, cx + radius * 0.7, cy + radius * 0.4);
  ctx.closePath();
  ctx.fill();

  // Mid orange-gold flame tongue
  ctx.fillStyle = "rgba(255, 170, 20, 0.92)";
  ctx.beginPath();
  ctx.moveTo(cx + radius * 0.4, cy + radius * 0.25);
  ctx.quadraticCurveTo(cx - radius * 0.2, cy - radius * 1.1 + flicker * 0.6, cx - radius * 1.45 - intensity * 5, cy - radius * 0.1);
  ctx.quadraticCurveTo(cx - radius * 0.7, cy + radius * 0.5, cx + radius * 0.4, cy + radius * 0.25);
  ctx.closePath();
  ctx.fill();

  // White-hot core spark
  ctx.fillStyle = "#fff7cc";
  ctx.beginPath();
  ctx.arc(cx - radius * 0.35, cy + 0.5, radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

function drawTreTrauRider(
  ctx: CanvasRenderingContext2D,
  moving: boolean,
  nowMs: number,
  lowGraphics: boolean,
  seed: number
): void {
  // Periodic wheelie ("đôi khi bốc đầu khi lái xe") when moving!
  const cycleMs = 2900;
  const phaseMs = (nowMs + seed) % cycleMs;
  let wheelieRatio = 0;
  if (moving && phaseMs >= 1650 && phaseMs <= 2750) {
    const p = (phaseMs - 1650) / 1100;
    wheelieRatio = Math.sin(p * Math.PI);
  }
  const wheelieAngle = -wheelieRatio * 0.5; // up to ~28.6 deg nose-up!
  const engineVib = Math.sin(nowMs * 0.085) * 0.9;

  // --- 1. BLAZING "CHÁY PHỐ" FIRE TRAIL ON ASPHALT BEHIND BIKE ---
  if (!lowGraphics) {
    ctx.save();
    // Long glowing fire tracks trailing on the road
    const trailLen = moving ? 46 + wheelieRatio * 20 : 18;
    const fireGrad = ctx.createLinearGradient(-12, 8, -12 - trailLen, 8);
    fireGrad.addColorStop(0, "rgba(255, 238, 120, 0.95)");
    fireGrad.addColorStop(0.35, "rgba(255, 115, 0, 0.8)");
    fireGrad.addColorStop(0.75, "rgba(220, 38, 38, 0.45)");
    fireGrad.addColorStop(1, "rgba(220, 38, 38, 0)");
    ctx.fillStyle = fireGrad;
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.lineTo(-12 - trailLen, 6 + Math.sin(nowMs * 0.03) * 2.5);
    ctx.lineTo(-12 - trailLen, 12);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.fill();

    // Dancing street-fire licks & sparks behind the rear wheel
    const sparkCount = wheelieRatio > 0.3 ? 6 : 4;
    for (let i = 0; i < sparkCount; i += 1) {
      const t = (nowMs * 0.0055 + i * (1 / sparkCount)) % 1;
      const fx = -16 - t * (moving ? 42 : 16);
      const fy = 8 - t * (10 + (i % 2) * 8) + Math.sin(nowMs * 0.03 + i * 2) * 2;
      ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#ff5722";
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.beginPath();
      ctx.arc(fx, fy, (3.2 - t * 2) * (1 + wheelieRatio * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- 2. 2-STROKE XÌ PO BILLOWING BLUE-WHITE EXHAUST SMOKE ("PHỤT KHÓI") ---
  ctx.save();
  const smokeCount = lowGraphics ? 3 : 6;
  for (let s = 0; s < smokeCount; s += 1) {
    const t = (nowMs * (moving ? 0.0032 : 0.0018) + s * (1 / smokeCount)) % 1;
    const sx = -24 - t * (moving ? 58 : 30);
    const sy = -4 - t * 18 + Math.sin(t * 7 + s * 1.9) * 4;
    const r = 4 + t * 11;
    ctx.fillStyle = `rgba(214, 234, 255, ${(1 - t) * 0.56})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // --- 3. PIVOT BIKE + RIDER AROUND REAR AXLE FOR WHEELIES ("BỐC ĐẦU") ---
  const rearAxleX = -14;
  const rearAxleY = 6;
  ctx.save();
  ctx.translate(rearAxleX, rearAxleY);
  ctx.rotate(wheelieAngle);
  ctx.translate(-rearAxleX, -rearAxleY + engineVib * 0.4);

  // Flaming rear & front tires ("bánh xe nổi lửa"!)
  drawWheelFlame(ctx, -14, 6, 8, nowMs, 0.8 + wheelieRatio * 0.9);
  drawWheelFlame(ctx, 17, 6, 7.5, nowMs + 140, wheelieRatio > 0.25 ? 0.45 : 0.75);

  // Rear & front wheels (spinning silver spoked Sport rims)
  const wheelSpin = moving ? nowMs * 0.045 : 0;
  for (const wx of [-14, 17]) {
    ctx.fillStyle = "#181018";
    ctx.beginPath();
    ctx.arc(wx, 6, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fb923c";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Inner bright rim + spinning spokes
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(wx, 6, 4.2, 0, Math.PI * 2);
    ctx.stroke();
    for (let sp = 0; sp < 3; sp += 1) {
      const a = wheelSpin + (sp * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(wx - Math.cos(a) * 4, 6 - Math.sin(a) * 4);
      ctx.lineTo(wx + Math.cos(a) * 4, 6 + Math.sin(a) * 4);
      ctx.stroke();
    }
  }

  // Prominent angled chrome 2-stroke expansion chamber exhaust ("pô Xì Po"!)
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-2, 6);
  ctx.lineTo(-14, 3);
  ctx.lineTo(-27, -4);
  ctx.stroke();
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-14, 2.2);
  ctx.lineTo(-26, -4.4);
  ctx.stroke();
  // Exhaust muzzle pop flame!
  if (Math.floor(nowMs / 95) % 2 === 0) {
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(-28.5, -4.8, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Suzuki Sport ("Xì Po") slim red/white underbone frame & fairing
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(-21, -7);
  ctx.lineTo(-4, -8);
  ctx.lineTo(13, -15);
  ctx.lineTo(19, -8);
  ctx.lineTo(12, 3);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-17, -1);
  ctx.closePath();
  ctx.fill();

  // Classic white racing stripe + black slim saddle
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.moveTo(-16, -4.5);
  ctx.lineTo(14, -11);
  ctx.lineTo(15, -7.5);
  ctx.lineTo(-14, -1.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#18181b";
  ctx.beginPath();
  ctx.roundRect(-16, -11, 20, 5, 2.5);
  ctx.fill();

  // Front forks & low sport handlebars
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(17, 6);
  ctx.lineTo(10, -19);
  ctx.stroke();
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(6, -19);
  ctx.lineTo(13, -19);
  ctx.stroke();

  // Bright headlight lens
  ctx.fillStyle = "#fef08a";
  ctx.beginPath();
  ctx.ellipse(15.5, -14.5, 3, 2.2, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // --- 4. TRẺ TRÂU RIDER (NO HELMET, SPIKY DYED HAIR, FLIP-FLOPS!) ---
  // Leg + flip-flop ("dép tổ ong") on footpeg
  ctx.strokeStyle = "#334155"; // ripped shorts
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-5, -10);
  ctx.lineTo(3, -4);
  ctx.stroke();
  ctx.strokeStyle = "#fde6cf"; // bare calf
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(3, -4);
  ctx.lineTo(1, 3);
  ctx.stroke();
  ctx.fillStyle = "#fef08a"; // dép tổ ong
  ctx.fillRect(-1, 2, 6, 2.5);

  // Flashy street hoodie / bomber torso leaning dynamically
  const leanX = wheelieRatio > 0.2 ? -3 : 2;
  ctx.fillStyle = "#18181b";
  ctx.strokeStyle = "#ff2a55";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-12 + leanX, -29, 15, 19, 5);
  ctx.fill();
  ctx.stroke();
  // Neon stripe down jacket
  ctx.fillStyle = "#ff9f1c";
  ctx.fillRect(-6 + leanX, -28, 3, 17);

  // Left arm gripping handlebar
  ctx.strokeStyle = "#18181b";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-2 + leanX, -24);
  ctx.lineTo(9, -19);
  ctx.stroke();

  // Head + spiky bleached-gold/red dyed hair (NO helmet!)
  const hx = -3 + leanX;
  const hy = -36;
  ctx.fillStyle = "#fde6cf";
  ctx.beginPath();
  ctx.arc(hx, hy, 7.6, 0, Math.PI * 2);
  ctx.fill();

  // Iconic spiky dyed-blond/crimson "Trẻ Trâu" hair blowing back!
  const hairWave = Math.sin(nowMs * 0.03) * 1.8;
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.moveTo(hx - 6, hy - 3);
  ctx.lineTo(hx - 14, hy - 9 + hairWave);
  ctx.lineTo(hx - 6, hy - 8);
  ctx.lineTo(hx - 11, hy - 15 - hairWave * 0.5);
  ctx.lineTo(hx - 1, hy - 10);
  ctx.lineTo(hx + 2, hy - 15 + hairWave * 0.4);
  ctx.lineTo(hx + 7, hy - 8);
  ctx.lineTo(hx + 6, hy - 3);
  ctx.closePath();
  ctx.fill();
  // Red dye streak highlight
  ctx.fillStyle = "#ff2a55";
  ctx.beginPath();
  ctx.moveTo(hx - 5, hy - 6);
  ctx.lineTo(hx - 12, hy - 12 + hairWave * 0.5);
  ctx.lineTo(hx - 2, hy - 9);
  ctx.closePath();
  ctx.fill();

  // Cheeky street shades + confident grin
  ctx.fillStyle = "#09090b";
  ctx.fillRect(hx + 1, hy - 2.5, 6.2, 3);
  ctx.fillStyle = "#f97316";
  ctx.fillRect(hx + 2, hy - 2, 4.2, 1.4);
  ctx.strokeStyle = "#7f1d1d";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(hx + 3.5, hy + 2, 2.2, 0.1, Math.PI * 0.85);
  ctx.stroke();

  // --- 5. CẦM PHÓNG LỢN (LONG STEEL PIPE + GLEAMING BLADE) ---
  ctx.save();
  const spearBob = Math.sin(nowMs * 0.028) * 0.06;
  ctx.translate(-1 + leanX, -24);
  ctx.rotate(-0.28 + spearBob - wheelieRatio * 0.18);

  // Right arm holding steel pipe
  ctx.strokeStyle = "#fde6cf";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(7, -2);
  ctx.stroke();

  // Long steel pipe ("tuýp sắt")
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-22, 2);
  ctx.lineTo(40, -6);
  ctx.stroke();
  // Red grip tape wrap
  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(2, -1);
  ctx.lineTo(12, -2.3);
  ctx.stroke();

  // Gleaming welded blade at tip ("lưỡi phóng lợn")
  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(39, -8.5);
  ctx.lineTo(59, -9.5);
  ctx.quadraticCurveTo(51, -1, 39, -3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Metallic shine highlight
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(43, -7);
  ctx.lineTo(55, -8.5);
  ctx.stroke();

  ctx.restore(); // end phóng lợn
  ctx.restore(); // end wheelie transform

  // --- 6. FUNNY CALLOUT BADGE WHEN POPPING A WHEELIE! ---
  if (wheelieRatio > 0.55) {
    ctx.save();
    ctx.font = "800 9.5px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(24, 8, 12, 0.9)";
    ctx.strokeText("BỐC ĐẦU!! 🔥", 12, -52);
    ctx.fillStyle = "#fde047";
    ctx.fillText("BỐC ĐẦU!! 🔥", 12, -52);
    ctx.restore();
  }
}

function drawArrestChainsOverlay(ctx: CanvasRenderingContext2D, nowMs: number): void {
  const sirenRed = Math.floor(nowMs / 170) % 2 === 0;
  ctx.save();

  // Heavy metallic iron chains criss-crossing over the vehicle/avatar ("BỊ XÍCH")
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 2.6;
  ctx.setLineDash([4, 2.5]);
  ctx.beginPath();
  ctx.moveTo(-22, -14);
  ctx.lineTo(22, 6);
  ctx.moveTo(-22, 6);
  ctx.lineTo(22, -14);
  ctx.stroke();
  ctx.setLineDash([]);

  // Handcuff rings ("còng số 8") right in center
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(-5, -4, 4.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(5, -4, 4.5, 0, Math.PI * 2);
  ctx.stroke();

  // Flashing mini police siren beacon above head
  const sirenY = -44;
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-12, sirenY - 5, 24, 8, 3);
  ctx.fill();
  ctx.fillStyle = sirenRed ? "#ef4444" : "#7f1d1d";
  ctx.fillRect(-10, sirenY - 4, 9, 6);
  ctx.fillStyle = !sirenRed ? "#3b82f6" : "#1e3a8a";
  ctx.fillRect(1, sirenY - 4, 9, 6);

  // Siren glow
  ctx.fillStyle = sirenRed ? "rgba(239, 68, 68, 0.35)" : "rgba(59, 130, 246, 0.35)";
  ctx.beginPath();
  ctx.arc(sirenRed ? -6 : 6, sirenY - 1, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHeadAndAccessory(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accessory: TrafficPlayer["accessory"]
): void {
  ctx.fillStyle = "#fde6cf";
  ctx.beginPath();
  ctx.arc(x, y, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2b1c26";
  ctx.beginPath();
  ctx.arc(x, y - 1.5, 8.6, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#261621";
  ctx.beginPath();
  ctx.arc(x + 3.2, y + 0.5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  if (accessory === "non-la") {
    ctx.fillStyle = "#f2d398";
    ctx.strokeStyle = "#c99b52";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - 16);
    ctx.lineTo(x - 14, y - 5);
    ctx.lineTo(x + 14, y - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (accessory === "star-band") {
    ctx.strokeStyle = "#ffda9a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 7);
    ctx.lineTo(x - 7, y - 14);
    ctx.moveTo(x + 4, y - 7);
    ctx.lineTo(x + 7, y - 14);
    ctx.stroke();
    ctx.fillStyle = "#ffe9ad";
    ctx.beginPath();
    ctx.arc(x - 7, y - 14, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 7, y - 14, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (accessory === "lantern") {
    ctx.fillStyle = "#e8544f";
    ctx.beginPath();
    ctx.roundRect(x - 7, y - 14, 14, 8, 4);
    ctx.fill();
  } else if (accessory === "scarf") {
    ctx.fillStyle = "#ffd18b";
    ctx.fillRect(x - 8, y + 7, 16, 4);
  }
}

function drawPothole(ctx: CanvasRenderingContext2D, obs: RoadObstacle, nowMs: number): void {
  ctx.save();
  ctx.translate(obs.x, obs.y);

  // Cracked outer rim
  ctx.fillStyle = "#3a3142";
  ctx.beginPath();
  ctx.ellipse(0, 0, obs.width * 0.52, obs.height * 0.54, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Deep dark crater
  ctx.fillStyle = "#0e0a12";
  ctx.beginPath();
  ctx.ellipse(1, 1, obs.width * 0.42, obs.height * 0.4, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Murky water sheen inside pothole
  ctx.fillStyle = "rgba(110, 165, 210, 0.25)";
  ctx.beginPath();
  ctx.ellipse(-2, 2, obs.width * 0.26, obs.height * 0.2, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Radiating asphalt crack lines
  ctx.strokeStyle = "rgba(12, 8, 16, 0.85)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-obs.width * 0.45, -2);
  ctx.lineTo(-obs.width * 0.62, -6);
  ctx.moveTo(obs.width * 0.4, 4);
  ctx.lineTo(obs.width * 0.58, 9);
  ctx.moveTo(4, -obs.height * 0.46);
  ctx.lineTo(10, -obs.height * 0.66);
  ctx.stroke();

  // Subtle warning dot pulse so drivers can spot and dodge it
  const pulse = 0.55 + 0.45 * Math.sin(nowMs * 0.006 + obs.x);
  ctx.fillStyle = `rgba(251, 191, 36, ${pulse * 0.7})`;
  ctx.font = "700 8.5px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Ổ GÀ", 0, -obs.height * 0.68);
  ctx.restore();
}

function drawFloodPuddle(ctx: CanvasRenderingContext2D, obs: RoadObstacle, nowMs: number): void {
  ctx.save();
  ctx.translate(obs.x, obs.y);

  // Shimmering rainwater patch
  ctx.fillStyle = "rgba(56, 148, 214, 0.34)";
  ctx.beginPath();
  ctx.ellipse(0, 0, obs.width * 0.52, obs.height * 0.52, 0.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(125, 211, 252, 0.2)";
  ctx.beginPath();
  ctx.ellipse(-6, -2, obs.width * 0.32, obs.height * 0.28, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Animated water ripple ring
  const ringT = (nowMs * 0.0008 + obs.x * 0.01) % 1;
  ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - ringT) * 0.45})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(
    4,
    2,
    obs.width * (0.12 + ringT * 0.32),
    obs.height * (0.12 + ringT * 0.3),
    0,
    0,
    Math.PI * 2
  );
  ctx.stroke();

  ctx.fillStyle = "rgba(186, 230, 253, 0.68)";
  ctx.font = "700 8px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("NGẬP NƯỚC", 0, -obs.height * 0.58);
  ctx.restore();
}

function drawPoliceZone(ctx: CanvasRenderingContext2D, obs: RoadObstacle, nowMs: number): void {
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.007 + obs.x);
  ctx.save();
  ctx.translate(obs.x, obs.y);

  // Amber-red inspection lane highlight
  ctx.fillStyle = `rgba(245, 158, 11, ${0.12 + pulse * 0.1})`;
  ctx.beginPath();
  ctx.roundRect(-obs.width * 0.52, -obs.height * 0.48, obs.width * 1.04, obs.height * 0.96, 8);
  ctx.fill();

  ctx.strokeStyle = `rgba(251, 191, 36, ${0.42 + pulse * 0.32})`;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-obs.width * 0.5, -obs.height * 0.46, obs.width, obs.height * 0.92);
  ctx.restore();
}

function drawTrafficCone(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(x, y - 10);
  ctx.lineTo(x - 5.5, y + 3);
  ctx.lineTo(x + 5.5, y + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff7ed";
  ctx.fillRect(x - 3.2, y - 4.5, 6.4, 2.5);
  ctx.fillStyle = "#c2410c";
  ctx.fillRect(x - 6.5, y + 2, 13, 2.2);
}

function drawPoliceOfficer(ctx: CanvasRenderingContext2D, obs: RoadObstacle, nowMs: number): void {
  const wave = Math.sin(nowMs * 0.009 + obs.x) * 0.45;
  const flashRed = Math.floor(nowMs / 280) % 2 === 0;

  ctx.save();
  ctx.translate(obs.x, obs.y);

  // Safety cones framing the checkpoint
  drawTrafficCone(ctx, -obs.width * 0.42, obs.height * 0.32);
  drawTrafficCone(ctx, obs.width * 0.42, obs.height * 0.32);

  // Mini "CHỐT CSGT" sign board
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-26, -24, 3, 22);
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.roundRect(-38, -32, 28, 12, 3);
  ctx.fill();
  ctx.fillStyle = "#1c1917";
  ctx.font = "800 7.5px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CSGT", -24, -23.5);

  // Officer shadow
  ctx.fillStyle = "rgba(8, 3, 12, 0.5)";
  ctx.beginPath();
  ctx.ellipse(6, 5, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vietnamese CSGT uniform (distinctive warm mustard-gold/tan)
  ctx.fillStyle = "#8a6220";
  ctx.fillRect(2, -4, 4, 9);
  ctx.fillRect(7, -4, 4, 9);

  ctx.fillStyle = "#dfa83c";
  ctx.beginPath();
  ctx.roundRect(-2, -20, 16, 17, 5);
  ctx.fill();
  // Reflective neon-yellow traffic vest stripes
  ctx.fillStyle = "#bef264";
  ctx.fillRect(0, -14, 12, 2.5);
  ctx.fillRect(4.5, -19, 3, 13);

  // Head & peaked cap with red star badge
  ctx.fillStyle = "#fde6cf";
  ctx.beginPath();
  ctx.arc(6, -27, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c9922c";
  ctx.beginPath();
  ctx.roundRect(-1, -34, 14, 5.5, 2.5);
  ctx.fill();
  ctx.fillStyle = "#1c1917";
  ctx.fillRect(0, -30, 13, 2);
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(6, -31.5, 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Waving arm + glowing red/white traffic baton (gậy chỉ huy)
  ctx.save();
  ctx.translate(13, -16);
  ctx.rotate(-0.5 + wave);
  ctx.strokeStyle = "#dfa83c";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(8, -6);
  ctx.stroke();

  // Red-white baton
  ctx.strokeStyle = flashRed ? "#ff3b4f" : "#ffffff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(8, -6);
  ctx.lineTo(17, -15);
  ctx.stroke();

  // Glowing tip
  ctx.fillStyle = flashRed ? "rgba(255, 59, 79, 0.45)" : "rgba(251, 191, 36, 0.45)";
  ctx.beginPath();
  ctx.arc(17, -15, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Floating mini label
  ctx.fillStyle = "#fde68a";
  ctx.font = "700 8.5px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("HỎI THĂM!", 6, -40);
  ctx.restore();
}

function drawBrokenCar(ctx: CanvasRenderingContext2D, obs: RoadObstacle, nowMs: number): void {
  const hazardOn = Math.floor(nowMs / 320) % 2 === 0;
  ctx.save();
  ctx.translate(obs.x, obs.y);

  // Ground shadow
  ctx.fillStyle = "rgba(8, 3, 12, 0.55)";
  ctx.beginPath();
  ctx.ellipse(0, 12, 32, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Red warning triangle behind the stalled car
  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-40, -1);
  ctx.lineTo(-46, 9);
  ctx.lineTo(-34, 9);
  ctx.closePath();
  ctx.stroke();

  // Car body
  ctx.fillStyle = obs.color || "#64748b";
  ctx.beginPath();
  ctx.roundRect(-28, -12, 54, 22, 6);
  ctx.fill();
  // Cabin window
  ctx.fillStyle = "rgba(186, 214, 232, 0.6)";
  ctx.beginPath();
  ctx.roundRect(-16, -19, 24, 11, 4);
  ctx.fill();
  // Popped-open hood (nắp capo bật lên!)
  ctx.strokeStyle = obs.color || "#94a3b8";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(10, -11);
  ctx.lineTo(24, -22);
  ctx.stroke();

  // Wheels
  ctx.fillStyle = "#120c14";
  ctx.beginPath();
  ctx.arc(-16, 10, 5, 0, Math.PI * 2);
  ctx.arc(16, 10, 5, 0, Math.PI * 2);
  ctx.fill();

  // Flashing hazard lights
  ctx.fillStyle = hazardOn ? "#fbbf24" : "#78350f";
  ctx.fillRect(-29, -8, 4, 5);
  ctx.fillRect(-29, 1, 4, 5);
  ctx.fillRect(24, -8, 4, 5);
  ctx.fillRect(24, 1, 4, 5);

  // Rising animated gray engine smoke puffs from open hood
  for (let s = 0; s < 3; s += 1) {
    const t = ((nowMs * 0.0009 + s * 0.33 + obs.x * 0.01) % 1);
    const sx = 19 + Math.sin(t * 5 + s) * 5;
    const sy = -14 - t * 24;
    const r = 4 + t * 6;
    ctx.fillStyle = `rgba(203, 213, 225, ${(1 - t) * 0.52})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#fca5a5";
  ctx.font = "700 8px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CHẾT MÁY", -2, -26);
  ctx.restore();
}

function drawConstructionBarrier(
  ctx: CanvasRenderingContext2D,
  obs: RoadObstacle,
  nowMs: number
): void {
  const blink = Math.floor(nowMs / 380) % 2 === 0;
  ctx.save();
  ctx.translate(obs.x, obs.y);

  // Shadow
  ctx.fillStyle = "rgba(8, 3, 12, 0.5)";
  ctx.beginPath();
  ctx.ellipse(0, 9, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Barrier legs
  ctx.fillStyle = "#334155";
  ctx.fillRect(-24, -12, 4, 21);
  ctx.fillRect(20, -12, 4, 21);

  // Yellow-black hazard striped board
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.roundRect(-30, -16, 60, 14, 3);
  ctx.fill();

  ctx.fillStyle = "#18181b";
  for (let sx = -26; sx < 24; sx += 12) {
    ctx.beginPath();
    ctx.moveTo(sx, -16);
    ctx.lineTo(sx + 6, -16);
    ctx.lineTo(sx + 2, -2);
    ctx.lineTo(sx - 4, -2);
    ctx.closePath();
    ctx.fill();
  }

  // Flashing amber beacon on top
  ctx.fillStyle = blink ? "#fbbf24" : "#92400e";
  ctx.beginPath();
  ctx.arc(0, -20, 4.5, 0, Math.PI * 2);
  ctx.fill();
  if (blink) {
    ctx.fillStyle = "rgba(251, 191, 36, 0.35)";
    ctx.beginPath();
    ctx.arc(0, -20, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Side cones
  drawTrafficCone(ctx, -35, 5);
  drawTrafficCone(ctx, 35, 5);

  ctx.fillStyle = "#fde047";
  ctx.font = "700 8px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("THI CÔNG", 0, -29);
  ctx.restore();
}
