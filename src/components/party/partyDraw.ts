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
  const heightRatio = canvasWidth < 640 ? 0.46 : 0.4;
  const drawHeight = Math.max(185, Math.min(340, canvasHeight * heightRatio));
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

  const dancePhase = nowMs * 0.011 + player.x * 0.05;
  const walkPhase = nowMs * 0.016 + player.x * 0.04;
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

  // Ground shadow + local player marker ring
  if (isSelf) {
    ctx.strokeStyle = "rgba(255, 218, 154, 0.72)";
    ctx.lineWidth = 2;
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
  ctx.strokeStyle = meta.hex;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-11, -24);
  ctx.lineTo(-17, -24 + Math.sin(armAngle) * 10);
  ctx.moveTo(11, -24);
  ctx.lineTo(17, -24 + Math.sin(-armAngle - (player.dancing ? 1.8 : 0)) * 10);
  ctx.stroke();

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
