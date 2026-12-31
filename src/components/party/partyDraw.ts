import {
  CHAT_BUBBLE_DURATION_MS,
  getColorMeta,
  PARTY_WORLD_HEIGHT,
  PARTY_WORLD_WIDTH,
} from "../../shared/partyTypes";
import type { FireworkOrb, PartyPlayer } from "../../shared/partyTypes";

export interface PickupEffect {
  x: number;
  y: number;
  tint: string;
  startedAt: number;
}

export interface RenderPlayer extends PartyPlayer {
  renderX: number;
  renderY: number;
  moving: boolean;
  coffeeDrink?: string | null;
  coffeeUntil?: number;
  sparklerUntil?: number;
}

export type PlazaStationId =
  | "misa_cafe"
  | "festival_drum"
  | "sky_lantern"
  | "sparkler_box"
  | "fortune_tree";

export interface PlazaStation {
  id: PlazaStationId;
  x: number;
  y: number;
  hitRadiusX: number;
  hitRadiusY: number;
  label: string;
}

export const PLAZA_STATIONS: readonly PlazaStation[] = [
  {
    id: "misa_cafe",
    x: 185,
    y: 126,
    hitRadiusX: 86,
    hitRadiusY: 64,
    label: "MISA CAFE",
  },
  {
    id: "festival_drum",
    x: 405,
    y: 96,
    hitRadiusX: 48,
    hitRadiusY: 46,
    label: "TRỐNG HỘI",
  },
  {
    id: "sky_lantern",
    x: 600,
    y: 86,
    hitRadiusX: 54,
    hitRadiusY: 46,
    label: "ĐÈN TRỜI",
  },
  {
    id: "sparkler_box",
    x: 805,
    y: 96,
    hitRadiusX: 48,
    hitRadiusY: 46,
    label: "PHÁO BÔNG",
  },
  {
    id: "fortune_tree",
    x: 1018,
    y: 126,
    hitRadiusX: 72,
    hitRadiusY: 66,
    label: "XIN QUẺ 2027",
  },
];

export interface MisaVisualState {
  brewingDrink: string | null;
  brewStartedAt: number;
  brewDurationMs: number;
  lastServedDrink: string | null;
  lastServedAt: number;
}

export interface PlazaStationAnimState {
  misa: MisaVisualState;
  drumHitAt: number;
  treeShakeAt: number;
  lanternLaunchAt: number;
  sparklerPickAt: number;
  hoveredStation: PlazaStationId | null;
  nearbyStation: PlazaStationId | null;
}

export interface SkyLantern {
  id: number;
  screenX: number;
  screenY: number;
  vy: number;
  drift: number;
  scale: number;
  swayPhase: number;
  wish: string;
  bornAt: number;
}

export interface FlyingSkyWish {
  id: number;
  screenX: number;
  screenY: number;
  vy: number;
  drift: number;
  swayPhase: number;
  text: string;
  author?: string;
  accent: string;
  scale: number;
  bornAt: number;
}

export interface PlazaShockwave {
  x: number;
  y: number;
  color: string;
  startedAt: number;
  durationMs: number;
  maxRadius: number;
}

export interface PlazaPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  color: string;
  bornAt: number;
  lifeMs: number;
}

export interface FloatingPlazaPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  startedAt: number;
  durationMs: number;
}

export interface PlazaLayout {
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  drawWidth: number;
  drawHeight: number;
}

export function computePlazaLayout(canvasWidth: number, canvasHeight: number): PlazaLayout {
  const isLandscapePhone = canvasHeight <= 500 && canvasWidth > canvasHeight;
  const heightRatio = isLandscapePhone ? 0.42 : canvasWidth < 640 ? 0.46 : 0.4;
  const minH = isLandscapePhone ? 128 : 185;
  const maxH = isLandscapePhone ? 180 : 340;
  const drawHeight = Math.max(minH, Math.min(maxH, canvasHeight * heightRatio));
  const drawWidth = canvasWidth;
  const offsetX = 0;
  const offsetY = canvasHeight - drawHeight;
  return {
    offsetX,
    offsetY,
    scaleX: drawWidth / PARTY_WORLD_WIDTH,
    scaleY: drawHeight / PARTY_WORLD_HEIGHT,
    drawWidth,
    drawHeight,
  };
}

export function screenToWorld(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  layout: PlazaLayout
): { x: number; y: number } {
  const localX = clientX - rect.left - layout.offsetX;
  const localY = clientY - rect.top - layout.offsetY;
  return {
    x: localX / layout.scaleX,
    y: localY / layout.scaleY,
  };
}

export function hitTestPlazaStation(worldX: number, worldY: number): PlazaStationId | null {
  for (const station of PLAZA_STATIONS) {
    const dx = Math.abs(worldX - station.x);
    const dy = Math.abs(worldY - (station.y - 26));
    if (dx <= station.hitRadiusX && dy <= station.hitRadiusY) {
      return station.id;
    }
  }
  return null;
}

export function findNearbyStation(worldX: number, worldY: number): PlazaStationId | null {
  let closest: PlazaStationId | null = null;
  let bestDist = 115;
  for (const station of PLAZA_STATIONS) {
    const dist = Math.hypot(worldX - station.x, (worldY - (station.y + 18)) * 1.15);
    if (dist < bestDist) {
      bestDist = dist;
      closest = station.id;
    }
  }
  return closest;
}

export function drawSkyLanterns(
  ctx: CanvasRenderingContext2D,
  lanterns: SkyLantern[],
  nowMs: number
): void {
  for (const l of lanterns) {
    const age = (nowMs - l.bornAt) / 1000;
    const sway = Math.sin(age * 1.5 + l.swayPhase) * 14;
    const x = l.screenX + sway;
    const y = l.screenY;
    const flicker = 0.88 + 0.12 * Math.sin(nowMs * 0.015 + l.swayPhase * 3);
    const fadeIn = Math.min(1, age * 2.4);
    const fadeOut = y < 40 ? Math.max(0, (y + 30) / 70) : 1;
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.01) continue;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(l.scale, l.scale);
    ctx.globalAlpha = alpha;

    // Outer warm atmospheric halo
    const halo = ctx.createRadialGradient(0, 2, 2, 0, 2, 34 * flicker);
    halo.addColorStop(0, "rgba(255, 214, 128, 0.52)");
    halo.addColorStop(0.5, "rgba(255, 146, 68, 0.18)");
    halo.addColorStop(1, "rgba(255, 120, 48, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 2, 34 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // Paper lantern trapezoid body
    const bodyGrad = ctx.createLinearGradient(0, -18, 0, 14);
    bodyGrad.addColorStop(0, "#e6643a");
    bodyGrad.addColorStop(0.45, "#ffae54");
    bodyGrad.addColorStop(1, "#fff1be");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-11, -15);
    ctx.quadraticCurveTo(0, -21, 11, -15);
    ctx.lineTo(7, 12);
    ctx.lineTo(-7, 12);
    ctx.closePath();
    ctx.fill();

    // Vertical ribs
    ctx.strokeStyle = "rgba(155, 48, 22, 0.35)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-4, -17);
    ctx.lineTo(-3, 12);
    ctx.moveTo(4, -17);
    ctx.lineTo(3, 12);
    ctx.stroke();

    // Rim & flame core
    ctx.fillStyle = "#5c2716";
    ctx.fillRect(-7, 11, 14, 2);
    ctx.fillStyle = "#fff8dc";
    ctx.beginPath();
    ctx.ellipse(0, 9.5, 2.8 * flicker, 3.6 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();

    // Short wish label hanging gently below
    if (l.wish) {
      ctx.font = "600 9.5px 'Be Vietnam Pro', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255, 240, 205, 0.85)";
      ctx.fillText(l.wish, 0, 25);
    }
    ctx.restore();
  }
}

export function drawFlyingSkyWishes(
  ctx: CanvasRenderingContext2D,
  wishes: FlyingSkyWish[],
  nowMs: number
): void {
  for (const w of wishes) {
    const age = (nowMs - w.bornAt) / 1000;
    const sway = Math.sin(age * 1.15 + w.swayPhase) * 18;
    const x = w.screenX + sway;
    const y = w.screenY;
    const fadeIn = Math.min(1, age * 1.5);
    const fadeOut = y < 86 ? Math.max(0, (y + 24) / 110) : 1;
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0.01) continue;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w.scale, w.scale);
    ctx.globalAlpha = alpha;

    ctx.font = "700 13.5px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const textWidth = Math.min(310, ctx.measureText(w.text).width);
    const padX = 20;
    const boxW = textWidth + padX * 2;
    const boxH = w.author ? 40 : 28;

    // Luminous festive halo drifting into the night sky
    const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, boxW * 0.56);
    halo.addColorStop(0, "rgba(255, 218, 140, 0.28)");
    halo.addColorStop(0.55, "rgba(255, 134, 178, 0.12)");
    halo.addColorStop(1, "rgba(255, 134, 178, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(0, 0, boxW * 0.62, boxH * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Translucent midnight-plum scroll pill with glowing gold/rose border
    ctx.fillStyle = "rgba(26, 11, 26, 0.78)";
    ctx.strokeStyle = w.accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, boxH / 2);
    ctx.fill();
    ctx.stroke();

    // Twinkling flanking stars
    const twinkle = 0.65 + 0.35 * Math.sin(nowMs * 0.008 + w.swayPhase * 2);
    ctx.fillStyle = w.accent;
    ctx.globalAlpha = alpha * twinkle;
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillText("✦", -boxW / 2 + 11, w.author ? -5 : 0);
    ctx.fillText("✦", boxW / 2 - 11, w.author ? -5 : 0);
    ctx.globalAlpha = alpha;

    // Main wish text
    ctx.font = "700 13.5px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.fillStyle = "#fff4df";
    ctx.fillText(w.text, 0, w.author ? -6 : 0.5, boxW - 34);

    // Optional sender name for live player wishes
    if (w.author) {
      ctx.font = "600 10px 'Be Vietnam Pro', system-ui, sans-serif";
      ctx.fillStyle = w.accent;
      ctx.fillText(`— ${w.author}`, 0, 10, boxW - 28);
    }

    // Subtle rising golden ember sparks beneath the floating wish
    for (let s = 0; s < 3; s += 1) {
      const sp = (age * 1.3 + s * 0.33) % 1;
      const sx = (s - 1) * (boxW * 0.22) + Math.sin(age * 4 + s) * 3;
      const sy = boxH / 2 + 5 + sp * 14;
      ctx.fillStyle = w.accent;
      ctx.globalAlpha = alpha * (1 - sp) * 0.72;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8 * (1 - sp * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export function drawPlazaBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  layout: PlazaLayout,
  nowMs: number,
  isFinale: boolean
): void {
  const topY = layout.offsetY;

  // Lakeside stone promenade seated directly below the Hồ Gươm horizon edge
  const grad = ctx.createLinearGradient(0, topY, 0, height);
  grad.addColorStop(0, "rgba(34, 19, 34, 0.94)");
  grad.addColorStop(0.18, "rgba(24, 13, 25, 0.97)");
  grad.addColorStop(1, "rgba(13, 7, 15, 0.99)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, topY, width, height - topY);

  // Subtle warm lakeside glow just beneath the parapet rail
  const rimGrad = ctx.createLinearGradient(0, topY, 0, topY + 34);
  rimGrad.addColorStop(0, isFinale ? "rgba(255, 214, 140, 0.24)" : "rgba(255, 206, 132, 0.14)");
  rimGrad.addColorStop(1, "rgba(255, 206, 132, 0)");
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, topY, width, 34);

  // Perspective tile lines
  ctx.save();
  ctx.strokeStyle = isFinale ? "rgba(255, 218, 154, 0.18)" : "rgba(255, 218, 154, 0.1)";
  ctx.lineWidth = 1;
  const cols = 12;
  for (let i = 0; i <= cols; i += 1) {
    const t = i / cols;
    const xTop = width * (0.04 + t * 0.92);
    const xBot = width * (-0.14 + t * 1.28);
    ctx.beginPath();
    ctx.moveTo(xTop, topY + 12);
    ctx.lineTo(xBot, height);
    ctx.stroke();
  }
  const rows = 5;
  for (let r = 1; r <= rows; r += 1) {
    const p = (r / rows) ** 1.35;
    const y = topY + 12 + p * (height - topY - 12);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  // Golden parapet ledge separating the walkable deck from Hồ Gươm
  ctx.fillStyle = "rgba(44, 24, 38, 0.95)";
  ctx.fillRect(0, topY, width, 10);
  ctx.strokeStyle = isFinale ? "rgba(255, 224, 158, 0.88)" : "rgba(255, 218, 154, 0.62)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, topY + 1);
  ctx.lineTo(width, topY + 1);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 218, 154, 0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, topY + 10);
  ctx.lineTo(width, topY + 10);
  ctx.stroke();

  // Festive hanging string lights along the parapet
  const lanternCount = Math.max(8, Math.floor(width / 108));
  for (let i = 0; i < lanternCount; i += 1) {
    const t = (i + 0.5) / lanternCount;
    const lx = t * width;
    const sway = Math.sin(nowMs * 0.002 + i * 1.3) * 2;
    const sag = Math.sin((i % 3) * (Math.PI / 2)) * 8;
    const ly = topY + 10 + sag;

    // Warm halo
    ctx.fillStyle = isFinale
      ? i % 2 === 0
        ? "rgba(255, 214, 130, 0.25)"
        : "rgba(255, 130, 175, 0.22)"
      : "rgba(255, 209, 139, 0.16)";
    ctx.beginPath();
    ctx.arc(lx + sway, ly, 16, 0, Math.PI * 2);
    ctx.fill();

    // Small lantern body
    ctx.fillStyle = i % 3 === 0 ? "#e8544f" : "#ffd18b";
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly, 4.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff4d8";
    ctx.beginPath();
    ctx.arc(lx + sway, ly, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStationHighlight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  active: boolean,
  nowMs: number,
  tint = "255, 218, 154"
): void {
  const pulse = 0.72 + 0.28 * Math.sin(nowMs * 0.006);
  ctx.save();
  ctx.fillStyle = `rgba(${tint}, ${active ? 0.18 * pulse : 0.06})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  if (active) {
    ctx.strokeStyle = `rgba(${tint}, ${0.85 * pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(x, y + 4, rx + 4, ry + 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStationLabelPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  highlighted: boolean
): void {
  ctx.save();
  ctx.font = "700 10.5px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = highlighted ? "rgba(255, 218, 154, 0.96)" : "rgba(24, 12, 24, 0.88)";
  ctx.strokeStyle = highlighted ? "#fff3d6" : "rgba(255, 218, 154, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, 18, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = highlighted ? "#2b1620" : "#ffda9a";
  ctx.fillText(text, x, y + 12.5);
  ctx.restore();
}

const MISA_IDLE_LINES = [
  "MISA pha cà phê miễn phí!",
  "Thử cà phê trứng nóng nhé ☕",
  "Uống cà phê MISA chạy cực nhanh!",
  "Chúc năm mới 2027 tỉnh táo!",
];

export function drawPlazaStation(
  ctx: CanvasRenderingContext2D,
  station: PlazaStation,
  layout: PlazaLayout,
  nowMs: number,
  anim: PlazaStationAnimState
): void {
  const x = layout.offsetX + station.x * layout.scaleX;
  const y = layout.offsetY + station.y * layout.scaleY;
  const compact = layout.drawWidth < 720;
  const scale = Math.max(0.66, Math.min(1.06, Math.min(layout.drawHeight / 275, layout.drawWidth / 920)));
  const highlighted =
    anim.hoveredStation === station.id || anim.nearbyStation === station.id;

  if (station.id === "misa_cafe") {
    drawMisaCafeStation(ctx, x, y, scale, nowMs, anim.misa, highlighted, compact);
    return;
  }
  if (station.id === "festival_drum") {
    drawFestivalDrumStation(ctx, x, y, scale, nowMs, anim.drumHitAt, highlighted, compact);
    return;
  }
  if (station.id === "sky_lantern") {
    drawSkyLanternStation(ctx, x, y, scale, nowMs, anim.lanternLaunchAt, highlighted, compact);
    return;
  }
  if (station.id === "sparkler_box") {
    drawSparklerStation(ctx, x, y, scale, nowMs, anim.sparklerPickAt, highlighted, compact);
    return;
  }
  if (station.id === "fortune_tree") {
    drawFortuneTreeStation(ctx, x, y, scale, nowMs, anim.treeShakeAt, highlighted, compact);
  }
}

function drawMisaCafeStation(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  nowMs: number,
  misa: MisaVisualState,
  highlighted: boolean,
  compact: boolean
): void {
  const isBrewing =
    misa.brewingDrink !== null && nowMs - misa.brewStartedAt < misa.brewDurationMs;
  const brewProgress = isBrewing
    ? Math.min(1, (nowMs - misa.brewStartedAt) / misa.brewDurationMs)
    : 0;
  const recentlyServed =
    !isBrewing && misa.lastServedDrink !== null && nowMs - misa.lastServedAt < 4200;

  drawStationHighlight(ctx, x, y, 66 * scale, 18 * scale, highlighted || isBrewing, nowMs, "110, 232, 255");

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft warm coffee booth ambient glow
  const glow = ctx.createRadialGradient(0, -34, 8, 0, -34, 82);
  glow.addColorStop(0, "rgba(255, 206, 128, 0.28)");
  glow.addColorStop(0.6, "rgba(92, 220, 255, 0.1)");
  glow.addColorStop(1, "rgba(255, 196, 110, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -34, 82, 0, Math.PI * 2);
  ctx.fill();

  // Ground shadow
  ctx.fillStyle = "rgba(8, 3, 10, 0.56)";
  ctx.beginPath();
  ctx.ellipse(0, 5, 58, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Canopy posts
  ctx.fillStyle = "#5c342e";
  ctx.fillRect(-52, -88, 5, 88);
  ctx.fillRect(47, -88, 5, 88);

  // Back wall backdrop (warm plum glass)
  ctx.fillStyle = "rgba(38, 20, 36, 0.88)";
  ctx.beginPath();
  ctx.roundRect(-48, -76, 96, 56, 6);
  ctx.fill();

  // --- ROBOT BARISTA "MISA" (standing behind the counter) ---
  const robotBob = Math.sin(nowMs * (isBrewing ? 0.015 : 0.004)) * (isBrewing ? 2.6 : 1.5);
  ctx.save();
  ctx.translate(2, -32 + robotBob);

  // Robot torso (sleek pearl white & champagne gold)
  const bodyGrad = ctx.createLinearGradient(-15, -24, 15, 6);
  bodyGrad.addColorStop(0, "#f5f8ff");
  bodyGrad.addColorStop(1, "#cfd9e8");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-15, -20, 30, 24, 9);
  ctx.fill();
  ctx.strokeStyle = "#f4b965";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Chest LED badge reading "MISA"
  ctx.fillStyle = "#192638";
  ctx.beginPath();
  ctx.roundRect(-11, -13, 22, 10, 4);
  ctx.fill();
  ctx.fillStyle = isBrewing ? "#ffd670" : "#67e8f9";
  ctx.font = "800 6.5px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MISA", 0, -5.8);

  // Neck joint
  ctx.fillStyle = "#6c7a8e";
  ctx.fillRect(-4, -24, 8, 5);

  // Robot head (rounded cute barista bot)
  const headTilt = isBrewing ? Math.sin(nowMs * 0.012) * 0.08 : Math.sin(nowMs * 0.0025) * 0.04;
  ctx.save();
  ctx.translate(0, -34);
  ctx.rotate(headTilt);

  // Antenna with glowing orb
  ctx.strokeStyle = "#f4b965";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(0, -21);
  ctx.stroke();
  ctx.fillStyle = isBrewing ? "#ff98c3" : "#67e8f9";
  ctx.beginPath();
  ctx.arc(0, -22, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Ear pods (gold headphones)
  ctx.fillStyle = "#f4b965";
  ctx.beginPath();
  ctx.roundRect(-19, -5, 4, 10, 2);
  ctx.roundRect(15, -5, 4, 10, 2);
  ctx.fill();

  // Head shell
  ctx.fillStyle = "#f7faff";
  ctx.strokeStyle = "#d9c298";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-16, -13, 32, 23, 10);
  ctx.fill();
  ctx.stroke();

  // Dark glass visor face
  ctx.fillStyle = "#121b2b";
  ctx.beginPath();
  ctx.roundRect(-12.5, -9, 25, 14.5, 6);
  ctx.fill();

  // Expressive LED eyes
  const blink = !isBrewing && Math.sin(nowMs * 0.0033) > 0.96;
  if (isBrewing) {
    // Excited star/sparkle eyes while brewing
    ctx.fillStyle = "#ffd670";
    ctx.font = "700 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("★", -5.5, 1.5);
    ctx.fillText("★", 5.5, 1.5);
  } else if (recentlyServed) {
    // Happy curved ^_^ eyes
    ctx.strokeStyle = "#ff9cc2";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-5.5, -0.5, 3, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5.5, -0.5, 3, Math.PI, Math.PI * 2);
    ctx.stroke();
  } else if (blink) {
    ctx.strokeStyle = "#67e8f9";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, -1.5);
    ctx.lineTo(-3, -1.5);
    ctx.moveTo(3, -1.5);
    ctx.lineTo(8, -1.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#67e8f9";
    ctx.beginPath();
    ctx.ellipse(-5.5, -2, 2.3, 3.1, 0, 0, Math.PI * 2);
    ctx.ellipse(5.5, -2, 2.3, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cute LED smile
    ctx.strokeStyle = "#67e8f9";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0.5, 3.4, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  ctx.restore();

  // Articulated robotic arms
  ctx.strokeStyle = "#dce5f2";
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  // Left arm reaching toward espresso machine
  const leftSwing = isBrewing ? Math.sin(nowMs * 0.018) * 5 : Math.sin(nowMs * 0.003) * 1.5;
  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.lineTo(-24, -6 + leftSwing);
  ctx.stroke();
  // Right arm pouring / waving
  const rightWave = isBrewing
    ? -4 + Math.sin(nowMs * 0.02) * 5
    : Math.sin(nowMs * 0.0055) * 6 - 10;
  ctx.beginPath();
  ctx.moveTo(14, -12);
  ctx.lineTo(25, rightWave);
  ctx.stroke();
  // Robotic claw tips
  ctx.fillStyle = "#f4b965";
  ctx.beginPath();
  ctx.arc(-24, -6 + leftSwing, 3, 0, Math.PI * 2);
  ctx.arc(25, rightWave, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore(); // end robot MISA

  // --- CAFÉ COUNTER ---
  const counterGrad = ctx.createLinearGradient(0, -28, 0, 6);
  counterGrad.addColorStop(0, "#6d3b32");
  counterGrad.addColorStop(0.3, "#492424");
  counterGrad.addColorStop(1, "#2a131c");
  ctx.fillStyle = counterGrad;
  ctx.beginPath();
  ctx.roundRect(-55, -24, 110, 28, 6);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 218, 154, 0.55)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Wooden counter top ledge
  ctx.fillStyle = "#d99e63";
  ctx.beginPath();
  ctx.roundRect(-59, -28, 118, 7, 3.5);
  ctx.fill();
  ctx.fillStyle = "#ffdfa8";
  ctx.fillRect(-56, -28, 112, 2);

  // Espresso machine on left side of counter
  ctx.fillStyle = "#c9433e";
  ctx.beginPath();
  ctx.roundRect(-48, -48, 22, 20, 4);
  ctx.fill();
  ctx.fillStyle = "#e6edf7";
  ctx.fillRect(-45, -45, 16, 6);
  ctx.fillStyle = "#2b1926";
  ctx.fillRect(-42, -37, 10, 9);
  // Brewing stream when active
  if (isBrewing) {
    ctx.strokeStyle = "#8a4822";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-37, -37);
    ctx.lineTo(-37, -30);
    ctx.stroke();
  }
  // Tiny coffee cup under espresso nozzle
  ctx.fillStyle = "#fff5e4";
  ctx.fillRect(-40, -33, 6, 5);

  // Takeaway coffee cups on right side of counter + rising steam
  ctx.fillStyle = "#fff5e4";
  ctx.beginPath();
  ctx.moveTo(28, -28);
  ctx.lineTo(38, -28);
  ctx.lineTo(39.5, -39);
  ctx.lineTo(26.5, -39);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e08d45";
  ctx.fillRect(27.5, -35.5, 11, 3.5);
  ctx.fillStyle = "#362127";
  ctx.fillRect(25.5, -41, 15, 2.5);

  // Animated coffee steam wisps
  for (let s = 0; s < 3; s += 1) {
    const phase = ((nowMs * (isBrewing ? 0.0028 : 0.0014) + s * 0.33) % 1);
    const sx = (isBrewing ? -37 : 33) + Math.sin(phase * Math.PI * 2 + s) * 3.5;
    const sy = -42 - phase * 18;
    ctx.strokeStyle = `rgba(255, 245, 228, ${(1 - phase) * 0.65})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.2 + phase * 2, 0, Math.PI);
    ctx.stroke();
  }

  // Front counter illuminated gold emblem or brewing progress bar
  if (isBrewing) {
    ctx.fillStyle = "rgba(18, 9, 18, 0.8)";
    ctx.beginPath();
    ctx.roundRect(-36, -15, 72, 11, 5.5);
    ctx.fill();
    ctx.fillStyle = "#67e8f9";
    ctx.beginPath();
    ctx.roundRect(-34, -13, 68 * brewProgress, 7, 3.5);
    ctx.fill();
  } else {
    ctx.fillStyle = "#ffda9a";
    ctx.font = "700 8.5px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ROBOT PHA CÀ PHÊ", 0, -8);
  }

  // Awning / Roof sign "MISA CAFE"
  const roofGrad = ctx.createLinearGradient(0, -104, 0, -84);
  roofGrad.addColorStop(0, "#a82d38");
  roofGrad.addColorStop(1, "#6b1b29");
  ctx.fillStyle = roofGrad;
  ctx.beginPath();
  ctx.roundRect(-58, -101, 116, 18, 6);
  ctx.fill();
  ctx.strokeStyle = "#ffda9a";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = "#fff4d8";
  ctx.font = "800 11.5px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("☕ MISA CAFE", 0, -88.5);

  // Floating speech bubble above MISA Cafe
  const bubbleText = isBrewing
    ? `Đang pha ${misa.brewingDrink}…`
    : recentlyServed
      ? `Mời bạn dùng ${misa.lastServedDrink}!`
      : MISA_IDLE_LINES[Math.floor(nowMs / 4600) % MISA_IDLE_LINES.length];

  ctx.font = "600 10.5px 'Be Vietnam Pro', system-ui, sans-serif";
  const bW = Math.min(186, ctx.measureText(bubbleText).width + 18);
  const bY = -132 + Math.sin(nowMs * 0.004) * 2;
  ctx.fillStyle = isBrewing ? "rgba(224, 249, 255, 0.96)" : "rgba(255, 246, 232, 0.94)";
  ctx.beginPath();
  ctx.roundRect(-bW / 2, bY, bW, 23, 10);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, bY + 23);
  ctx.lineTo(4, bY + 23);
  ctx.lineTo(0, bY + 28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2b1620";
  ctx.fillText(bubbleText, 0, bY + 15, bW - 12);

  ctx.restore();

  drawStationLabelPill(
    ctx,
    x,
    y + 10 * scale,
    compact ? "MISA Cafe" : "Robot MISA · Pha cà phê",
    highlighted
  );
}

function drawFestivalDrumStation(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  nowMs: number,
  drumHitAt: number,
  highlighted: boolean,
  compact: boolean
): void {
  const hitAge = (nowMs - drumHitAt) / 360;
  const hitBounce = hitAge >= 0 && hitAge < 1 ? Math.sin(hitAge * Math.PI * 3) * (1 - hitAge) * 0.12 : 0;

  drawStationHighlight(ctx, x, y, 36 * scale, 12 * scale, highlighted, nowMs, "255, 198, 102");

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (1 + hitBounce), scale * (1 - hitBounce * 0.6));

  // Shadow
  ctx.fillStyle = "rgba(8, 3, 10, 0.48)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden crossed stand
  ctx.strokeStyle = "#8a5233";
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-16, 3);
  ctx.lineTo(14, -22);
  ctx.moveTo(16, 3);
  ctx.lineTo(-14, -22);
  ctx.stroke();

  // Red lacquered drum body
  ctx.fillStyle = "#c93535";
  ctx.strokeStyle = "#f4b965";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, -26, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cream drumhead
  ctx.fillStyle = "#fae7c3";
  ctx.beginPath();
  ctx.ellipse(0, -26, 15, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Golden star emblem on drumhead
  ctx.fillStyle = "#d99330";
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 6.5 : 3;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = -26 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Drumsticks hovering / striking
  const strike = hitAge >= 0 && hitAge < 1 ? Math.sin(hitAge * Math.PI * 2) * 0.45 : Math.sin(nowMs * 0.004) * 0.08;
  ctx.save();
  ctx.translate(18, -42);
  ctx.rotate(-0.4 + strike);
  ctx.strokeStyle = "#e8be82";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-18, 12);
  ctx.stroke();
  ctx.fillStyle = "#ffd685";
  ctx.beginPath();
  ctx.arc(-18, 12, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();

  drawStationLabelPill(ctx, x, y + 8 * scale, compact ? "Trống hội" : "Gõ trống hội", highlighted);
}

function drawSkyLanternStation(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  nowMs: number,
  lanternLaunchAt: number,
  highlighted: boolean,
  compact: boolean
): void {
  const pulse = 0.85 + 0.15 * Math.sin(nowMs * 0.006);
  const justLaunched = nowMs - lanternLaunchAt < 900;

  drawStationHighlight(ctx, x, y, 40 * scale, 12 * scale, highlighted || justLaunched, nowMs, "255, 190, 102");

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Warm lantern glow
  const glow = ctx.createRadialGradient(0, -34, 4, 0, -34, 44 * pulse);
  glow.addColorStop(0, "rgba(255, 200, 110, 0.36)");
  glow.addColorStop(1, "rgba(255, 150, 60, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -34, 44 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Woven wooden stand / basket
  ctx.fillStyle = "#5c3329";
  ctx.strokeStyle = "#d99d5e";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-24, -18, 48, 21, 5);
  ctx.fill();
  ctx.stroke();

  // Hovering preview lantern above basket
  const hover = Math.sin(nowMs * 0.005) * 4;
  ctx.save();
  ctx.translate(0, -36 + hover);
  const bodyGrad = ctx.createLinearGradient(0, -14, 0, 12);
  bodyGrad.addColorStop(0, "#e6643a");
  bodyGrad.addColorStop(0.5, "#ffae54");
  bodyGrad.addColorStop(1, "#fff1be");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-11, -13);
  ctx.quadraticCurveTo(0, -19, 11, -13);
  ctx.lineTo(7, 11);
  ctx.lineTo(-7, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff8dc";
  ctx.beginPath();
  ctx.arc(0, 8, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Side miniature lanterns tucked in basket
  ctx.fillStyle = "#f29d4b";
  ctx.fillRect(-18, -24, 9, 8);
  ctx.fillRect(9, -24, 9, 8);

  ctx.restore();

  drawStationLabelPill(ctx, x, y + 8 * scale, compact ? "Đèn trời" : "Thả đèn trời", highlighted);
}

function drawSparklerStation(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  nowMs: number,
  sparklerPickAt: number,
  highlighted: boolean,
  compact: boolean
): void {
  const recent = nowMs - sparklerPickAt < 800;
  drawStationHighlight(ctx, x, y, 36 * scale, 12 * scale, highlighted || recent, nowMs, "255, 146, 198");

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Shadow
  ctx.fillStyle = "rgba(8, 3, 10, 0.48)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 22, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Festive crimson sparkler bucket
  ctx.fillStyle = "#b82d41";
  ctx.strokeStyle = "#ffda9a";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-16, -24);
  ctx.lineTo(16, -24);
  ctx.lineTo(12, 3);
  ctx.lineTo(-12, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold ribbon band
  ctx.fillStyle = "#f4b965";
  ctx.fillRect(-14, -15, 28, 4.5);

  // Sticking-out sparkler wands
  const sticks = [
    { x1: -7, y1: -24, x2: -13, y2: -44 },
    { x1: 0, y1: -24, x2: 1, y2: -49 },
    { x1: 7, y1: -24, x2: 14, y2: -43 },
  ];
  ctx.strokeStyle = "#e8d2b0";
  ctx.lineWidth = 2;
  for (const s of sticks) {
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }

  // Crackling animated sparks at center wand tip
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + nowMs * 0.012;
    const len = 5 + ((nowMs * 0.04 + i * 3) % 7);
    ctx.strokeStyle = i % 2 === 0 ? "#ffe599" : "#ff96c5";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(1, -49);
    ctx.lineTo(1 + Math.cos(a) * len, -49 + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(1, -49, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  drawStationLabelPill(ctx, x, y + 8 * scale, compact ? "Pháo bông" : "Pháo bông cầm tay", highlighted);
}

function drawFortuneTreeStation(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  nowMs: number,
  treeShakeAt: number,
  highlighted: boolean,
  compact: boolean
): void {
  const shakeAge = (nowMs - treeShakeAt) / 650;
  const shakeAngle =
    shakeAge >= 0 && shakeAge < 1
      ? Math.sin(shakeAge * Math.PI * 6) * (1 - shakeAge) * 0.08
      : Math.sin(nowMs * 0.0022) * 0.015;

  drawStationHighlight(ctx, x, y, 52 * scale, 16 * scale, highlighted, nowMs, "255, 152, 186");

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft rosy blossom glow
  const glow = ctx.createRadialGradient(0, -56, 8, 0, -56, 66);
  glow.addColorStop(0, "rgba(255, 148, 184, 0.28)");
  glow.addColorStop(1, "rgba(255, 148, 184, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -56, 66, 0, Math.PI * 2);
  ctx.fill();

  // Ground shadow
  ctx.fillStyle = "rgba(8, 3, 10, 0.54)";
  ctx.beginPath();
  ctx.ellipse(0, 5, 42, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crimson & gold ceramic pot
  ctx.fillStyle = "#b52834";
  ctx.strokeStyle = "#f4b965";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-22, -20);
  ctx.lineTo(22, -20);
  ctx.lineTo(16, 4);
  ctx.lineTo(-16, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#f4b965";
  ctx.fillRect(-24, -23, 48, 4);

  // Swaying peach tree trunk & branches
  ctx.save();
  ctx.translate(0, -20);
  ctx.rotate(shakeAngle);

  ctx.strokeStyle = "#5c332b";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-5, -24, 2, -46);
  ctx.stroke();

  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-1, -26);
  ctx.quadraticCurveTo(-20, -36, -34, -48);
  ctx.moveTo(0, -32);
  ctx.quadraticCurveTo(22, -42, 35, -52);
  ctx.moveTo(2, -44);
  ctx.quadraticCurveTo(-12, -64, -18, -74);
  ctx.moveTo(2, -46);
  ctx.quadraticCurveTo(14, -64, 18, -72);
  ctx.stroke();

  // Peach blossom clusters (Đào Nhật Tân)
  const clusters = [
    { cx: -32, cy: -50, r: 15, c: "#ff8ab3" },
    { cx: -16, cy: -70, r: 16, c: "#ffa4c4" },
    { cx: 4, cy: -62, r: 18, c: "#ff7ca8" },
    { cx: 22, cy: -68, r: 15, c: "#ffb0cc" },
    { cx: 34, cy: -52, r: 15, c: "#ff8ab3" },
    { cx: -14, cy: -46, r: 13, c: "#ffb8d1" },
    { cx: 18, cy: -44, r: 13, c: "#ff90b7" },
  ];
  for (const cl of clusters) {
    ctx.fillStyle = cl.c;
    ctx.beginPath();
    ctx.arc(cl.cx, cl.cy, cl.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe2ed";
    ctx.beginPath();
    ctx.arc(cl.cx - 3, cl.cy - 3, cl.r * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hanging golden lucky fortune tags ("Lộc", "Phúc")
  const tags = [
    { tx: -26, ty: -36 },
    { tx: 14, ty: -34 },
    { tx: 30, ty: -38 },
  ];
  for (let i = 0; i < tags.length; i += 1) {
    const tag = tags[i];
    const swing = Math.sin(nowMs * 0.004 + i * 1.4) * 2.2;
    ctx.strokeStyle = "#f4b965";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tag.tx, tag.ty - 6);
    ctx.lineTo(tag.tx + swing, tag.ty);
    ctx.stroke();
    ctx.fillStyle = "#d9323a";
    ctx.strokeStyle = "#ffd685";
    ctx.lineWidth = 1;
    ctx.fillRect(tag.tx + swing - 3.5, tag.ty, 7, 13);
    ctx.strokeRect(tag.tx + swing - 3.5, tag.ty, 7, 13);
  }
  ctx.restore(); // end tree sway

  // Bamboo fortune tube beside pot
  ctx.save();
  ctx.translate(-34, -4);
  if (shakeAge >= 0 && shakeAge < 1) {
    ctx.rotate(Math.sin(shakeAge * Math.PI * 10) * 0.25);
  }
  ctx.fillStyle = "#c98b44";
  ctx.strokeStyle = "#ffda9a";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-7, -18, 14, 22, 3);
  ctx.fill();
  ctx.stroke();
  // Fortune sticks peeking out
  ctx.strokeStyle = "#ffe9b8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-3, -18);
  ctx.lineTo(-5, -26);
  ctx.moveTo(0, -18);
  ctx.lineTo(0, -28);
  ctx.moveTo(3, -18);
  ctx.lineTo(5, -25);
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  drawStationLabelPill(
    ctx,
    x,
    y + 10 * scale,
    compact ? "Xin quẻ" : "Cây đào · Xin quẻ 2027",
    highlighted
  );
}

export function drawPlazaShockwaves(
  ctx: CanvasRenderingContext2D,
  waves: PlazaShockwave[],
  layout: PlazaLayout,
  nowMs: number
): void {
  for (const w of waves) {
    const p = (nowMs - w.startedAt) / w.durationMs;
    if (p < 0 || p >= 1) continue;
    const x = layout.offsetX + w.x * layout.scaleX;
    const y = layout.offsetY + w.y * layout.scaleY;
    const r = 18 + p * w.maxRadius;
    ctx.save();
    ctx.globalAlpha = (1 - p) * 0.85;
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 3.2 * (1 - p * 0.6);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawPlazaPetals(
  ctx: CanvasRenderingContext2D,
  petals: PlazaPetal[],
  layout: PlazaLayout,
  nowMs: number
): void {
  for (const pt of petals) {
    const p = (nowMs - pt.bornAt) / pt.lifeMs;
    if (p < 0 || p >= 1) continue;
    const x = layout.offsetX + pt.x * layout.scaleX;
    const y = layout.offsetY + pt.y * layout.scaleY;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pt.rot);
    ctx.globalAlpha = p < 0.7 ? 0.92 : (1 - p) / 0.3;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawFloatingPopups(
  ctx: CanvasRenderingContext2D,
  popups: FloatingPlazaPopup[],
  layout: PlazaLayout,
  nowMs: number
): void {
  for (const pop of popups) {
    const p = (nowMs - pop.startedAt) / pop.durationMs;
    if (p < 0 || p >= 1) continue;
    const x = layout.offsetX + pop.x * layout.scaleX;
    const y = layout.offsetY + pop.y * layout.scaleY - 46 - p * 38;
    ctx.save();
    ctx.globalAlpha = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8);
    ctx.font = "700 13px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.textAlign = "center";
    const w = ctx.measureText(pop.text).width + 20;
    ctx.fillStyle = "rgba(22, 11, 22, 0.88)";
    ctx.strokeStyle = pop.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 15, w, 24, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, x, y + 1);
    ctx.restore();
  }
}

export function drawFireworkOrb(
  ctx: CanvasRenderingContext2D,
  orb: FireworkOrb,
  layout: PlazaLayout,
  nowMs: number
): void {
  const x = layout.offsetX + orb.x * layout.scaleX;
  const y = layout.offsetY + orb.y * layout.scaleY;
  const bob = Math.sin(nowMs * 0.004 + orb.x * 0.03) * 5;
  const pulse = 0.86 + 0.14 * Math.sin(nowMs * 0.006 + orb.y * 0.04);

  // Ground shadow
  ctx.fillStyle = "rgba(8, 3, 10, 0.45)";
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 11 * pulse, 4 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outer glow
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = orb.tint;
  ctx.beginPath();
  ctx.arc(0, 0, 19 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
  if (orb.kind === "bundle") {
    // Festive twin firework tubes wrapped in gold ribbon
    ctx.fillStyle = "#d94545";
    ctx.fillRect(-7, -9, 6, 17);
    ctx.fillStyle = "#f4b965";
    ctx.fillRect(1, -11, 6, 19);
    ctx.fillStyle = "#fff0c9";
    ctx.fillRect(-8, -1, 16, 3);
    // Fuse spark
    ctx.fillStyle = orb.tint;
    ctx.beginPath();
    ctx.arc(4, -14, 3.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else if (orb.kind === "star") {
    ctx.fillStyle = orb.tint;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 11 : 5;
      const a = (i * Math.PI) / 5 - Math.PI / 2 + nowMs * 0.0012;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff8e8";
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Spark orb
    ctx.fillStyle = orb.tint;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff8e8";
    ctx.beginPath();
    ctx.arc(-2, -2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPickupEffect(
  ctx: CanvasRenderingContext2D,
  effect: PickupEffect,
  layout: PlazaLayout,
  nowMs: number
): void {
  const age = (nowMs - effect.startedAt) / 550;
  if (age < 0 || age >= 1) return;
  const x = layout.offsetX + effect.x * layout.scaleX;
  const y = layout.offsetY + effect.y * layout.scaleY;

  ctx.save();
  ctx.globalAlpha = 1 - age;
  ctx.strokeStyle = effect.tint;
  ctx.lineWidth = 2.5 * (1 - age * 0.5);
  ctx.beginPath();
  ctx.arc(x, y, 12 + age * 40, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#fff0c9";
  ctx.font = "700 13px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("+1 pháo hoa", x, y - 16 - age * 28);
  ctx.restore();
}

export function drawAvatar(
  ctx: CanvasRenderingContext2D,
  player: RenderPlayer,
  isSelf: boolean,
  layout: PlazaLayout,
  nowMs: number
): void {
  const x = layout.offsetX + player.renderX * layout.scaleX;
  const y = layout.offsetY + player.renderY * layout.scaleY;
  const meta = getColorMeta(player.color);
  const hasCoffee = Boolean(player.coffeeUntil && nowMs < player.coffeeUntil);
  const hasSparkler = Boolean(player.sparklerUntil && nowMs < player.sparklerUntil);

  const dancePhase = nowMs * 0.011 + player.x * 0.05;
  const walkPhase = nowMs * (hasCoffee ? 0.022 : 0.016) + player.x * 0.04;
  const bobY = player.dancing
    ? -Math.abs(Math.sin(dancePhase)) * 11
    : player.moving
      ? -Math.abs(Math.sin(walkPhase)) * 4
      : Math.sin(nowMs * 0.0028 + player.x) * 1.4;
  const tilt = player.dancing
    ? Math.sin(dancePhase * 0.5) * 0.16
    : player.moving
      ? Math.sin(walkPhase) * 0.05
      : 0;
  const legSwing = player.dancing
    ? Math.sin(dancePhase) * 6
    : player.moving
      ? Math.sin(walkPhase) * 5
      : 0;

  // Ground shadow + local player marker ring (cyan-gold glow when caffeinated!)
  if (isSelf) {
    ctx.strokeStyle = hasCoffee ? "rgba(103, 232, 249, 0.85)" : "rgba(255, 218, 154, 0.72)";
    ctx.lineWidth = hasCoffee ? 2.4 : 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 21, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(8, 3, 10, 0.5)";
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 15, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y + bobY);
  ctx.rotate(tilt);

  // Legs
  ctx.fillStyle = "#2b1929";
  ctx.beginPath();
  ctx.roundRect(-8 + legSwing * 0.4, -10, 6, 12, 3);
  ctx.roundRect(2 - legSwing * 0.4, -10, 6, 12, 3);
  ctx.fill();

  // Body (festive ao dai / winter coat silhouette)
  ctx.fillStyle = meta.hex;
  ctx.beginPath();
  ctx.roundRect(-12, -31, 24, 24, 9);
  ctx.fill();
  // Trim stripe down center
  ctx.fillStyle = meta.trim;
  ctx.fillRect(-1.5, -28, 3, 18);

  // Arms
  const armAngle = player.dancing ? Math.sin(dancePhase) * 0.9 - 1.2 : 0.2;
  const leftHandY = -24 + Math.sin(armAngle) * 10;
  const rightHandY = hasSparkler
    ? -33 + Math.sin(nowMs * 0.015) * 4
    : -24 + Math.sin(-armAngle - (player.dancing ? 1.8 : 0)) * 10;
  ctx.strokeStyle = meta.hex;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-11, -24);
  ctx.lineTo(-17, leftHandY);
  ctx.moveTo(11, -24);
  ctx.lineTo(17, rightHandY);
  ctx.stroke();

  // Held MISA coffee cup (left hand) + rising warm steam
  if (hasCoffee) {
    ctx.save();
    ctx.translate(-19, leftHandY - 2);
    ctx.fillStyle = "#fff5e4";
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(4, -5);
    ctx.lineTo(3, 5);
    ctx.lineTo(-3, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#e08d45";
    ctx.fillRect(-3.6, -1.5, 7.2, 3);
    ctx.fillStyle = "#362127";
    ctx.fillRect(-4.5, -6.5, 9, 2);
    const steamP = (nowMs * 0.0022) % 1;
    ctx.strokeStyle = `rgba(255, 245, 228, ${(1 - steamP) * 0.85})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(Math.sin(steamP * 6) * 2, -9 - steamP * 10, 2, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // Held crackling handheld sparkler (right hand)
  if (hasSparkler) {
    ctx.save();
    ctx.translate(18, rightHandY);
    const tipX = 11;
    const tipY = -17 + Math.sin(nowMs * 0.018) * 3;
    ctx.strokeStyle = "#e6d2b5";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Sparkling radial burst at tip
    for (let s = 0; s < 9; s += 1) {
      const a = (s / 9) * Math.PI * 2 + nowMs * 0.022;
      const len = 5 + ((nowMs * 0.07 + s * 4.7) % 11);
      ctx.strokeStyle = s % 3 === 0 ? "#ffffff" : s % 2 === 0 ? "#ffe28a" : "#ff8fc2";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX + Math.cos(a) * len, tipY + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Scarf accessory
  if (player.accessory === "scarf") {
    ctx.fillStyle = "#ffd18b";
    ctx.beginPath();
    ctx.roundRect(-11, -34, 22, 6, 3);
    ctx.fill();
    ctx.fillRect(6, -30, 5, 11);
  }

  // Head
  ctx.fillStyle = "#fde6cf";
  ctx.beginPath();
  ctx.arc(0, -43, 12, 0, Math.PI * 2);
  ctx.fill();

  // Hair cap
  ctx.fillStyle = "#2b1c26";
  ctx.beginPath();
  ctx.arc(0, -45, 12.2, Math.PI, Math.PI * 2);
  ctx.fill();

  // Eyes facing direction
  const eyeShift = player.facing === "right" ? 2.2 : -2.2;
  ctx.fillStyle = "#261621";
  ctx.beginPath();
  ctx.arc(-4 + eyeShift, -42, 1.7, 0, Math.PI * 2);
  ctx.arc(4 + eyeShift, -42, 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheeks
  ctx.fillStyle = "rgba(255, 120, 150, 0.35)";
  ctx.beginPath();
  ctx.arc(-7 + eyeShift, -39, 2.3, 0, Math.PI * 2);
  ctx.arc(7 + eyeShift, -39, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = "#8c4a4a";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(eyeShift, -39, 3.2, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Head accessories
  if (player.accessory === "non-la") {
    ctx.fillStyle = "#f2d398";
    ctx.strokeStyle = "#c99b52";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(-20, -49);
    ctx.lineTo(20, -49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (player.accessory === "star-band") {
    ctx.strokeStyle = "#ffda9a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -53);
    ctx.lineTo(-10, -62);
    ctx.moveTo(6, -53);
    ctx.lineTo(10, -62);
    ctx.stroke();
    ctx.fillStyle = "#ffe9ad";
    ctx.beginPath();
    ctx.arc(-10, -63, 3.5, 0, Math.PI * 2);
    ctx.arc(10, -63, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (player.accessory === "lantern") {
    ctx.fillStyle = "#e8544f";
    ctx.beginPath();
    ctx.roundRect(-10, -62, 20, 11, 5);
    ctx.fill();
    ctx.fillStyle = "#ffd18b";
    ctx.fillRect(-10, -54, 20, 3);
    ctx.beginPath();
    ctx.arc(0, -65, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dancing music notes floating upward
  if (player.dancing) {
    const noteY = -66 - ((nowMs * 0.04) % 24);
    const noteX = Math.sin(nowMs * 0.008) * 10;
    ctx.fillStyle = "#ffd18b";
    ctx.font = "700 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.globalAlpha = 1 - ((nowMs * 0.04) % 24) / 24;
    ctx.fillText("♪", 18 + noteX * 0.4, noteY);
    ctx.fillText("♫", -18 - noteX * 0.4, noteY + 8);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // Nameplate below feet
  ctx.save();
  ctx.font = "600 11.5px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.textAlign = "center";
  const label = isSelf ? `${player.name} (bạn)` : player.name;
  const textWidth = ctx.measureText(label).width;
  const pillW = textWidth + 14;
  ctx.fillStyle = isSelf ? "rgba(255, 218, 154, 0.92)" : "rgba(28, 15, 28, 0.84)";
  ctx.beginPath();
  ctx.roundRect(x - pillW / 2, y + 10, pillW, 19, 9);
  ctx.fill();
  ctx.fillStyle = isSelf ? "#2b1620" : "#fff3e5";
  ctx.fillText(label, x, y + 23.5);
  ctx.restore();

  // Floating chat bubble above avatar
  if (player.chatText && nowMs - player.chatAt < CHAT_BUBBLE_DURATION_MS) {
    const remaining = CHAT_BUBBLE_DURATION_MS - (nowMs - player.chatAt);
    const alpha = Math.min(1, remaining / 600);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "500 12.5px 'Be Vietnam Pro', system-ui, sans-serif";
    const maxBubbleW = 210;
    const text = player.chatText.length > 52 ? `${player.chatText.slice(0, 51)}…` : player.chatText;
    const measured = Math.min(maxBubbleW, ctx.measureText(text).width + 20);
    const bubbleX = x - measured / 2;
    const bubbleY = y + bobY - 98;

    ctx.fillStyle = "rgba(255, 245, 232, 0.95)";
    ctx.beginPath();
    ctx.roundRect(bubbleX, bubbleY, measured, 28, 12);
    ctx.fill();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(x - 5, bubbleY + 28);
    ctx.lineTo(x + 5, bubbleY + 28);
    ctx.lineTo(x, bubbleY + 34);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#2b1620";
    ctx.textAlign = "center";
    ctx.fillText(text, x, bubbleY + 18, maxBubbleW - 14);
    ctx.restore();
  }
}
