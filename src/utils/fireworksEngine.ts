import type { WishTone } from "./wishes";

export type PaceMode = "party" | "gentle";
export type BurstShape = "bloom" | "ring" | "willow" | "heart" | "star" | "year";
type CueTuple = readonly [delay: number, x: number, y: number, shape: BurstShape, color: string, scale: number];

interface Particle {
  vx: number;
  vy: number;
  life: number;
  size: number;
  tint: string;
  phase: number;
  crackle: boolean;
}

interface Burst {
  x: number;
  y: number;
  start: number;
  ascent: number;
  originOffset: number;
  shape: BurstShape;
  color: string;
  source: string;
  life: number;
  scale: number;
  particles: Particle[];
  calm: boolean;
  gravity: number;
  trail: number;
  sounded: boolean;
}

interface ConfettiPiece {
  source: string;
  start: number;
  x: number;
  drift: number;
  fall: number;
  phase: number;
  size: number;
  color: string;
}

export interface SkyPoint {
  x: number;
  y: number;
}

const GOLD = "#ffd18b";
const ROSE = "#ff81ad";
const LAVENDER = "#cba6ff";
const ICE = "#9fe5ff";
const IVORY = "#fff0c9";
const COLORS = [GOLD, ROSE, LAVENDER, ICE];

const VOLLEY: ReadonlyArray<CueTuple> = [
  [0, 0.24, 0.34, "bloom", GOLD, 1.12],
  [130, 0.76, 0.3, "ring", ROSE, 1.08],
  [300, 0.5, 0.2, "willow", IVORY, 1.0],
];

const FINALE_CUES: ReadonlyArray<CueTuple> = [
  [0, 0.16, 0.35, "ring", GOLD, 1.28],
  [0, 0.84, 0.35, "ring", ROSE, 1.28],
  [320, 0.32, 0.22, "bloom", LAVENDER, 1.23],
  [320, 0.68, 0.22, "bloom", ICE, 1.23],
  [700, 0.5, 0.2, "heart", ROSE, 1.38],
  [1120, 0.14, 0.22, "willow", GOLD, 1.48],
  [1120, 0.86, 0.22, "willow", GOLD, 1.48],
  [1460, 0.33, 0.36, "ring", LAVENDER, 1.2],
  [1460, 0.67, 0.36, "ring", ICE, 1.2],
  [1820, 0.25, 0.24, "bloom", ROSE, 1.38],
  [1820, 0.75, 0.24, "bloom", ROSE, 1.38],
  [2120, 0.5, 0.19, "year", GOLD, 1.5],
  [2440, 0.11, 0.4, "bloom", GOLD, 1.18],
  [2440, 0.89, 0.4, "bloom", GOLD, 1.18],
  [2440, 0.5, 0.33, "ring", IVORY, 1.4],
];

const CELEBRATION_WAVES: ReadonlyArray<ReadonlyArray<CueTuple>> = [
  FINALE_CUES,
  [
    [0, 0.2, 0.3, "willow", GOLD, 1.38],
    [0, 0.8, 0.3, "willow", ROSE, 1.38],
    [340, 0.38, 0.22, "star", ICE, 1.24],
    [340, 0.62, 0.22, "star", LAVENDER, 1.24],
    [760, 0.5, 0.19, "year", GOLD, 1.52],
    [1180, 0.14, 0.34, "bloom", ROSE, 1.26],
    [1180, 0.86, 0.34, "bloom", ICE, 1.26],
    [1540, 0.5, 0.28, "ring", IVORY, 1.35],
  ],
  [
    [0, 0.28, 0.24, "heart", ROSE, 1.32],
    [0, 0.72, 0.24, "heart", GOLD, 1.32],
    [420, 0.16, 0.32, "ring", LAVENDER, 1.25],
    [420, 0.84, 0.32, "ring", ICE, 1.25],
    [820, 0.5, 0.2, "willow", GOLD, 1.48],
    [1260, 0.34, 0.3, "bloom", ROSE, 1.28],
    [1260, 0.66, 0.3, "bloom", GOLD, 1.28],
    [1640, 0.5, 0.22, "star", IVORY, 1.36],
  ],
  [
    [0, 0.15, 0.28, "bloom", GOLD, 1.32],
    [160, 0.32, 0.22, "ring", ROSE, 1.25],
    [320, 0.5, 0.18, "year", GOLD, 1.5],
    [480, 0.68, 0.22, "ring", ICE, 1.25],
    [640, 0.85, 0.28, "bloom", LAVENDER, 1.32],
    [1120, 0.25, 0.26, "willow", IVORY, 1.42],
    [1120, 0.75, 0.26, "willow", GOLD, 1.42],
    [1520, 0.5, 0.27, "heart", ROSE, 1.4],
  ],
];

const ROUTINES: Record<PaceMode, { duration: number; cues: ReadonlyArray<readonly [number, ReadonlyArray<CueTuple>]> }> = {
  party: {
    duration: 14800,
    cues: [
      [0, [[0, 0.16, 0.29, "bloom", GOLD, 1.15], [180, 0.84, 0.29, "ring", ROSE, 1.1]]],
      [1800, [[0, 0.24, 0.24, "willow", LAVENDER, 1.16], [340, 0.76, 0.36, "bloom", ICE, 1.08]]],
      [3600, VOLLEY],
      [6000, [[0, 0.14, 0.36, "ring", ROSE, 1.1], [230, 0.86, 0.36, "ring", GOLD, 1.1]]],
      [8200, FINALE_CUES],
    ],
  },
  gentle: {
    duration: 6700,
    cues: [
      [0, [[0, 0.23, 0.29, "bloom", GOLD, 0.9]]],
      [2400, [[0, 0.77, 0.3, "willow", ROSE, 0.95]]],
      [4700, [[0, 0.5, 0.2, "ring", LAVENDER, 0.86]]],
    ],
  },
};

const WISH_SHOWS: Record<WishTone, ReadonlyArray<CueTuple>> = {
  warm: [
    [0, 0.5, 0.21, "heart", GOLD, 1.32],
    [360, 0.19, 0.29, "willow", GOLD, 1.12],
    [520, 0.81, 0.29, "willow", ROSE, 1.12],
  ],
  playful: [
    [0, 0.5, 0.23, "star", GOLD, 1.24],
    [200, 0.19, 0.31, "ring", ICE, 1.1],
    [380, 0.8, 0.29, "bloom", ROSE, 1.1],
    [540, 0.29, 0.17, "star", LAVENDER, 0.8],
    [700, 0.73, 0.17, "star", IVORY, 0.8],
  ],
  formal: [
    [0, 0.5, 0.21, "year", GOLD, 1.48],
    [360, 0.18, 0.29, "willow", GOLD, 1.2],
    [360, 0.82, 0.29, "willow", GOLD, 1.2],
  ],
};

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function starPoint(index: number, count: number): [number, number] {
  const position = (index * 10) / count;
  const side = Math.floor(position);
  const angle = (side * Math.PI) / 5 - Math.PI / 2;
  const next = angle + Math.PI / 5;
  const radius = side % 2 ? 0.48 : 1;
  const progress = position - side;
  return [
    Math.cos(angle) * radius * (1 - progress) + Math.cos(next) * (1.48 - radius) * progress,
    Math.sin(angle) * radius * (1 - progress) + Math.sin(next) * (1.48 - radius) * progress,
  ];
}

export interface FireworksCallbacks {
  onFinaleChange?: (active: boolean) => void;
  onBurstSound?: (scale: number) => void;
}

export class FireworksEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private reflectCanvas: HTMLCanvasElement;
  private reflectCtx: CanvasRenderingContext2D | null;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private waterReflection = true;
  private bursts: Burst[] = [];
  private confetti: ConfettiPiece[] = [];
  private frameId = 0;
  private autoStart = 0;
  private cueIndex = 0;
  private finaleUntil = 0;
  private celebrationUntil = 0;
  private nextCelebrationWaveAt = 0;
  private celebrationWaveIndex = 0;
  private autoplay = true;
  private pace: PaceMode = "party";
  private reducedMotion = false;
  private yearPoints: Array<[number, number]> | null = null;
  private activeTrail: SkyPoint[] | null = null;
  private fadingTrail: { points: SkyPoint[]; end: number } | null = null;
  private callbacks: FireworksCallbacks;
  private resizeObserver: ResizeObserver | null = null;
  private mediaQuery: MediaQueryList | null = null;
  private destroyed = false;

  constructor(canvas: HTMLCanvasElement, callbacks: FireworksCallbacks = {}) {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize 2D canvas context");
    }
    this.canvas = canvas;
    this.ctx = ctx;
    this.reflectCanvas = document.createElement("canvas");
    this.reflectCtx = this.reflectCanvas.getContext("2d");
    this.callbacks = callbacks;

    this.mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.reducedMotion = this.mediaQuery.matches;
    this.autoplay = !this.reducedMotion;

    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    if (canvas.parentElement) {
      this.resizeObserver.observe(canvas.parentElement);
    }

    this.mediaQuery.addEventListener("change", this.handleMotionChange);
    document.addEventListener("visibilitychange", this.handleVisibilityChange);

    this.resetRoutine(250);
    // Launch an immediate warm welcome burst so first paint feels alive right away
    if (!this.reducedMotion) {
      this.enqueue(VOLLEY, performance.now() - 320, "welcome");
    }
    this.scheduleFrame();
  }

  public isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  public setCallbacks(callbacks: FireworksCallbacks): void {
    this.callbacks = callbacks;
  }

  public setAutoplay(enabled: boolean): void {
    if (this.autoplay === enabled) return;
    this.autoplay = enabled;
    this.clearEffects("auto");
    this.resetRoutine(180);
    this.scheduleFrame();
  }

  public setPace(pace: PaceMode): void {
    if (this.pace === pace) return;
    this.pace = pace;
    this.clearEffects("auto");
    this.resetRoutine(180);
    this.scheduleFrame();
  }

  public setWaterReflection(enabled: boolean): void {
    if (this.waterReflection === enabled) return;
    this.waterReflection = enabled;
    this.scheduleFrame();
  }

  public launchVolley(): void {
    this.enqueue(VOLLEY, performance.now(), "manual");
    this.scheduleFrame();
  }

  public launchAt(x: number, y: number, scale = 1.12): void {
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const shapes: BurstShape[] = ["bloom", "bloom", "ring", "willow"];
    const shape = shapes[Math.floor(Math.random() * shapes.length)];
    this.addBurst(x, y, performance.now(), shape, color, scale, "manual");
    this.scheduleFrame();
  }

  public launchColoredBurst(x: number, y: number, color: string, scale = 0.8): void {
    this.addBurst(x, y, performance.now(), "star", color, scale, "party");
    this.scheduleFrame();
  }

  public triggerPartyFinale(intensity = 1.5): void {
    const now = performance.now();
    this.clearEffects("auto");
    this.setFinale(true);
    this.enqueue(FINALE_CUES, now, "finale");
    if (!this.reducedMotion && intensity >= 1.5) {
      this.enqueue(VOLLEY, now + 2900, "finale");
      this.addConfetti(now + 2400, "finale");
    }
    if (!this.reducedMotion && intensity >= 2.2) {
      this.enqueue(FINALE_CUES, now + 5200, "finale");
    }
    this.scheduleFrame();
  }

  public startMidnightCelebration(durationMs = 10 * 60_000): void {
    const now = performance.now();
    const wasActive = this.celebrationUntil > now;
    const targetEnd = now + Math.max(2000, durationMs);
    this.celebrationUntil = Math.max(this.celebrationUntil, targetEnd);
    this.finaleUntil = this.celebrationUntil;
    this.callbacks.onFinaleChange?.(true);
    this.clearEffects("auto");

    if (!wasActive) {
      this.celebrationWaveIndex = 1;
      this.enqueue(FINALE_CUES, now, "finale");
      this.addConfetti(now + 900, "finale");
      this.nextCelebrationWaveAt = now + (this.reducedMotion ? 3600 : 2900);
    }
    this.scheduleFrame();
  }

  public stopMidnightCelebration(): void {
    if (this.celebrationUntil <= 0 && this.finaleUntil <= 0) return;
    this.celebrationUntil = 0;
    this.nextCelebrationWaveAt = 0;
    this.celebrationWaveIndex = 0;
    this.setFinale(false);
    this.clearEffects("finale");
    this.resetRoutine(850);
    this.scheduleFrame();
  }

  public launchWishShow(tone: WishTone): void {
    this.clearEffects("wish");
    const now = performance.now();
    this.enqueue(WISH_SHOWS[tone], now, "wish");
    if (tone === "playful") {
      this.addConfetti(now + 420, "wish");
    }
    this.scheduleFrame();
  }

  public toggleFinale(): boolean {
    if (this.finaleUntil > 0 || this.celebrationUntil > 0) {
      this.stopMidnightCelebration();
      return false;
    }
    this.clearEffects("auto");
    this.setFinale(true);
    this.enqueue(FINALE_CUES, performance.now(), "finale");
    this.scheduleFrame();
    return true;
  }

  public setActiveTrail(points: SkyPoint[] | null): void {
    this.activeTrail = points;
    if (points) {
      this.fadingTrail = null;
      this.scheduleFrame();
    }
  }

  public commitTrail(points: SkyPoint[]): void {
    this.activeTrail = null;
    if (points.length < 2) return;
    const now = performance.now();
    const count = Math.min(points.length, this.reducedMotion ? 3 : 8);
    for (let i = 0; i < count; i += 1) {
      const point = points[Math.round((i * (points.length - 1)) / Math.max(1, count - 1))];
      this.addBurst(point.x, point.y, now + i * 75, "bloom", COLORS[i % COLORS.length], 0.65, "drawn");
    }
    if (!this.reducedMotion) {
      this.fadingTrail = { points: [...points], end: now + 460 };
    }
    this.scheduleFrame();
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    }
    this.resizeObserver?.disconnect();
    this.mediaQuery?.removeEventListener("change", this.handleMotionChange);
    document.removeEventListener("visibilitychange", this.handleVisibilityChange);
  }

  private handleMotionChange = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
    this.setFinale(false);
    this.bursts = [];
    this.confetti = [];
    this.fadingTrail = null;
    this.resetRoutine(400);
    this.scheduleFrame();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      if (this.frameId) {
        cancelAnimationFrame(this.frameId);
        this.frameId = 0;
      }
      return;
    }
    this.clearEffects("auto");
    this.resetRoutine(350);
    this.scheduleFrame();
  };

  private getWaterMetrics(): { waterY: number; waterHeight: number } {
    // Both 16:9 background photos are bottom-aligned with cover; water spans the bottom ~9.8% of the photo.
    const renderedImgHeight = Math.max(this.height, (this.width * 9) / 16);
    const waterHeight = Math.min(this.height * 0.24, renderedImgHeight * 0.098);
    return {
      waterY: Math.max(0, this.height - waterHeight),
      waterHeight,
    };
  }

  private resize(): void {
    const host = this.canvas.parentElement;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const { waterHeight } = this.getWaterMetrics();
    this.reflectCanvas.width = Math.max(1, Math.round(this.width * 0.5));
    this.reflectCanvas.height = Math.max(1, Math.round(Math.max(16, waterHeight * 0.6)));
  }

  private getYearPoints(): Array<[number, number]> {
    if (this.yearPoints) return this.yearPoints;
    const stamp = document.createElement("canvas");
    stamp.width = 132;
    stamp.height = 48;
    const ink = stamp.getContext("2d");
    if (!ink) return [];
    ink.font = "700 42px Georgia, serif";
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    ink.fillText("2027", 66, 24);
    const { data } = ink.getImageData(0, 0, stamp.width, stamp.height);
    const points: Array<[number, number]> = [];
    for (let y = 2; y < stamp.height; y += 3) {
      for (let x = 2; x < stamp.width; x += 3) {
        if (data[(y * stamp.width + x) * 4 + 3] > 165) {
          points.push([(x - 66) / 48, (y - 24) / 48]);
        }
      }
    }
    this.yearPoints = points;
    return points;
  }

  private addBurst(
    x: number,
    y: number,
    start: number,
    shape: BurstShape,
    color: string,
    scale: number,
    source: string
  ): void {
    const calm = this.reducedMotion;
    const spread = Math.min(1.1, Math.max(0.45, this.width / 760 + 0.2)) * scale * (calm ? 0.65 : 1);
    const ring = shape === "ring";
    const heart = shape === "heart";
    const willow = shape === "willow";
    const yearPts = shape === "year" ? this.getYearPoints() : null;
    const star = shape === "star";
    const life = calm ? 720 : willow ? 2550 : yearPts ? 2300 : 1800;
    const count = yearPts
      ? yearPts.length
      : Math.round((this.width < 600 ? 68 : 112) * Math.min(1.1, spread));

    const particles: Particle[] = Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2 + randomBetween(-0.08, 0.08);
      const speed =
        (yearPts || star
          ? 248
          : ring || heart
            ? randomBetween(248, 282)
            : randomBetween(62, 342)) * spread;
      const sine = Math.sin(angle);
      const cosine = Math.cos(angle);
      const [dx, dy]: [number, number] = yearPts
        ? yearPts[index]
        : star
          ? starPoint(index, count)
          : [
              heart ? sine ** 3 : cosine,
              heart
                ? -(
                    13 * cosine -
                    5 * Math.cos(2 * angle) -
                    2 * Math.cos(3 * angle) -
                    Math.cos(4 * angle)
                  ) / 17
                : sine,
            ];
      return {
        vx: speed * dx,
        vy: speed * dy,
        life: (randomBetween(yearPts || star ? 0.85 : 0.56, 1) * life) / 1000,
        size: randomBetween(0.75, 2.2),
        tint: index % 5 ? color : IVORY,
        phase: randomBetween(0, Math.PI * 2),
        crackle: (willow || shape === "bloom") && index % 6 === 0,
      };
    });

    if (this.bursts.length >= 26) this.bursts.shift();
    this.bursts.push({
      x,
      y,
      start,
      shape,
      color,
      source,
      life,
      scale,
      particles,
      calm,
      ascent: calm ? 0 : randomBetween(390, 560),
      originOffset: randomBetween(-0.075, 0.075),
      gravity: willow ? 46 : yearPts ? 12 : 30,
      trail: willow ? 0.24 : 0.13,
      sounded: false,
    });
  }

  private addConfetti(start: number, source: string): void {
    if (this.reducedMotion) return;
    const count = this.width < 600 ? 44 : 74;
    for (let i = 0; i < count; i += 1) {
      this.confetti.push({
        source,
        start: start + randomBetween(0, 950),
        x: Math.random(),
        drift: randomBetween(-0.13, 0.13),
        fall: randomBetween(0.24, 0.5),
        phase: randomBetween(0, Math.PI * 2),
        size: randomBetween(2.2, 5.2),
        color: COLORS[i % COLORS.length],
      });
    }
    this.confetti = this.confetti.slice(-count * 2);
  }

  private enqueue(cues: ReadonlyArray<CueTuple>, start: number, source: string): void {
    const selected = this.reducedMotion && cues === FINALE_CUES ? cues.slice(0, 5) : cues;
    for (const [delay, x, y, shape, color, scale] of selected) {
      this.addBurst(x, y, start + delay, shape, color, scale, source);
    }
    if (cues === FINALE_CUES) {
      this.addConfetti(start + 980, source);
    }
  }

  private clearEffects(source: string): void {
    this.bursts = this.bursts.filter((b) => b.source !== source);
    this.confetti = this.confetti.filter((c) => c.source !== source);
  }

  private resetRoutine(delay = 250): void {
    this.cueIndex = 0;
    this.autoStart = performance.now() + delay;
  }

  private setFinale(active: boolean): void {
    this.finaleUntil = active ? performance.now() + (this.reducedMotion ? 1900 : 5400) : 0;
    this.callbacks.onFinaleChange?.(active);
  }

  private runCelebration(now: number): void {
    if (this.celebrationUntil <= 0) return;
    if (now >= this.celebrationUntil) {
      this.celebrationUntil = 0;
      this.nextCelebrationWaveAt = 0;
      this.celebrationWaveIndex = 0;
      this.setFinale(false);
      this.resetRoutine(900);
      return;
    }
    this.finaleUntil = this.celebrationUntil;
    if (now >= this.nextCelebrationWaveAt) {
      const wave = CELEBRATION_WAVES[this.celebrationWaveIndex % CELEBRATION_WAVES.length];
      this.celebrationWaveIndex += 1;
      this.enqueue(wave, now, "finale");
      if (!this.reducedMotion && wave !== FINALE_CUES) {
        this.addConfetti(now + 650, "finale");
      }
      this.nextCelebrationWaveAt = now + (this.reducedMotion ? 3800 : 3000);
    }
  }

  private runRoutine(now: number): void {
    if (!this.autoplay || this.finaleUntil > 0 || this.celebrationUntil > 0) return;
    const routine = ROUTINES[this.pace];
    if (now >= this.autoStart + routine.duration) {
      this.autoStart = now;
      this.cueIndex = 0;
    }
    const cue = routine.cues[this.cueIndex];
    if (cue && now >= this.autoStart + cue[0]) {
      this.enqueue(cue[1], now, "auto");
      this.cueIndex += 1;
    }
  }

  private drawRocket(burst: Burst, time: number, x: number, y: number): void {
    const ctx = this.ctx;
    const progress = time / burst.ascent;
    const { waterY } = this.getWaterMetrics();
    const launchFloor = this.waterReflection ? waterY - 4 : this.height * 0.89;
    const originY = Math.max(launchFloor, y + 28);
    const originX = x + this.width * burst.originOffset;
    const tailProgress = Math.max(0, progress - 0.18);
    const rx = x + (originX - x) * (1 - progress) ** 2;
    const ry = y + (originY - y) * (1 - progress) ** 1.5;
    const tx = x + (originX - x) * (1 - tailProgress) ** 2;
    const ty = y + (originY - y) * (1 - tailProgress) ** 1.5;

    const glow = ctx.createLinearGradient(rx, ry, tx, ty + 1);
    glow.addColorStop(0, IVORY);
    glow.addColorStop(0.28, burst.color);
    glow.addColorStop(1, "transparent");

    ctx.globalAlpha = 0.96;
    ctx.strokeStyle = glow;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(tx, ty + 1);
    ctx.stroke();

    ctx.fillStyle = IVORY;
    ctx.beginPath();
    ctx.arc(rx, ry, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBurst(burst: Burst, now: number): void {
    const ctx = this.ctx;
    const elapsed = now - burst.start;
    if (elapsed < 0) return;

    const x = burst.x * this.width;
    const y = burst.y * this.height;

    if (elapsed < burst.ascent) {
      this.drawRocket(burst, elapsed, x, y);
      return;
    }

    if (!burst.sounded) {
      burst.sounded = true;
      this.callbacks.onBurstSound?.(burst.scale);
    }

    const age = (elapsed - burst.ascent) / 1000;
    const travel = (t: number) => (1 - Math.exp(-1.75 * t)) / 1.75;
    const distance = travel(age);
    const tailAge = Math.max(0, age - burst.trail);
    const tailDistance = travel(tailAge);
    const drop = burst.calm ? 0 : burst.gravity * age * age;
    const tailDrop = burst.calm ? 0 : burst.gravity * tailAge * tailAge;

    // Bright bloom flash
    if (age < 0.34 && !burst.calm) {
      const intensity = (1 - age / 0.34) ** 2;
      const radius = 22 + age * 240;
      const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
      halo.addColorStop(0, IVORY);
      halo.addColorStop(0.22, burst.color);
      halo.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.26 * intensity;
      ctx.fillStyle = halo;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    for (const p of burst.particles) {
      if (age >= p.life) continue;
      const fade = (1 - age / p.life) ** 1.22;
      const shimmer = burst.calm ? 1 : 0.72 + 0.28 * Math.cos(age * 16 + p.phase);
      const px = x + p.vx * distance;
      const py = y + p.vy * distance + drop;

      ctx.globalAlpha = fade * 0.78;
      ctx.strokeStyle = p.tint;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(x + p.vx * tailDistance, y + p.vy * tailDistance + tailDrop);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.globalAlpha = fade * shimmer;
      ctx.fillStyle = p.crackle && age > p.life * 0.55 && Math.sin(age * 45 + p.phase) > 0.35 ? IVORY : p.tint;
      ctx.fillRect(px - p.size * 0.3, py - p.size * 0.3, p.size * 1.45, p.size * 1.45);
    }
  }

  private drawConfetti(piece: ConfettiPiece, now: number): void {
    const ctx = this.ctx;
    const age = (now - piece.start) / 1000;
    if (age < 0) return;
    const x = this.width * (piece.x + piece.drift * age) + 14 * Math.sin(age * 2.1 + piece.phase);
    const y = this.height * (piece.fall * age - 0.04);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(piece.phase + age * 2.4);
    ctx.globalAlpha = Math.min(0.76, age * 2, (3.2 - age) * 2);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -1, piece.size, 2 + Math.abs(Math.sin(age * 5 + piece.phase)));
    ctx.restore();
  }

  private drawTrail(now: number): void {
    if (this.fadingTrail && now >= this.fadingTrail.end) {
      this.fadingTrail = null;
    }
    const points = this.activeTrail || this.fadingTrail?.points;
    if (!points || points.length < 2) return;

    const ctx = this.ctx;
    ctx.globalAlpha = this.activeTrail ? 0.9 : Math.max(0, (this.fadingTrail!.end - now) / 460);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(points[0].x * this.width, points[0].y * this.height);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x * this.width, points[i].y * this.height);
    }
    ctx.stroke();
  }

  private drawWaterReflection(now: number, waterY: number, waterHeight: number): void {
    const ctx = this.ctx;
    const rctx = this.reflectCtx;
    if (!rctx || waterHeight < 4 || this.width < 4) return;

    const rW = this.reflectCanvas.width;
    const rH = this.reflectCanvas.height;
    const skyPxH = Math.max(1, Math.min(this.canvas.height, Math.round(waterY * this.dpr)));

    // Mirror the rendered sky vertically into the lightweight reflection buffer
    rctx.save();
    rctx.setTransform(1, 0, 0, 1, 0, 0);
    rctx.clearRect(0, 0, rW, rH);
    rctx.translate(0, rH);
    rctx.scale(1, -1);
    rctx.drawImage(this.canvas, 0, 0, this.canvas.width, skyPxH, 0, 0, rW, rH);
    rctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, waterY, this.width, waterHeight);
    ctx.clip();
    ctx.globalCompositeOperation = "lighter";

    // 1. Rippled inverted mirror of actual firework shapes & light trails
    const slices = this.reducedMotion ? 1 : 22;
    for (let i = 0; i < slices; i += 1) {
      const t0 = i / slices;
      const t1 = (i + 1) / slices;
      const srcY = t0 * rH;
      const srcH = Math.max(0.5, (t1 - t0) * rH);
      const dstY = waterY + t0 * waterHeight;
      const dstH = (t1 - t0) * waterHeight + 0.7;
      const wave = this.reducedMotion
        ? 0
        : Math.sin(now * 0.0028 + i * 0.85) * (1.2 + t0 * 4.6) +
          Math.cos(now * 0.0017 + i * 1.45) * (0.7 + t0 * 2.2);
      const edgeFade = i === 0 ? 0.55 : 1;
      const depthFade = 0.66 - t0 * 0.24;
      ctx.globalAlpha = edgeFade * depthFade;
      ctx.drawImage(this.reflectCanvas, 0, srcY, rW, srcH, wave, dstY, this.width, dstH);
    }

    // 2. Shimmering vertical water-surface light columns & ripple glints beneath active bursts
    for (const burst of this.bursts) {
      const elapsed = now - burst.start;
      if (elapsed < 0) continue;
      const bx = burst.x * this.width;

      if (elapsed < burst.ascent) {
        // Subtle ascending rocket reflection streak on the water
        const progress = elapsed / burst.ascent;
        const originX = bx + this.width * burst.originOffset;
        const rx = bx + (originX - bx) * (1 - progress) ** 2;
        const streakH = waterHeight * (0.28 + progress * 0.42);
        const grad = ctx.createLinearGradient(rx, waterY, rx, waterY + streakH);
        grad.addColorStop(0, burst.color);
        grad.addColorStop(1, "transparent");
        ctx.globalAlpha = 0.26 * (1 - progress * 0.45);
        ctx.fillStyle = grad;
        ctx.fillRect(rx - 3, waterY, 6, streakH);
        continue;
      }

      const age = (elapsed - burst.ascent) / 1000;
      const lifeSec = burst.life / 1000;
      if (age >= lifeSec) continue;

      const fade = (1 - age / lifeSec) ** 1.35;
      const flash = age < 0.38 ? (1 - age / 0.38) ** 2 : 0;
      const spreadX = (36 + Math.min(1, age * 1.4) * 86) * burst.scale;

      // Soft colored surface glow spreading across the lake/river under the burst
      const glow = ctx.createRadialGradient(
        bx,
        waterY + waterHeight * 0.32,
        2,
        bx,
        waterY + waterHeight * 0.45,
        spreadX
      );
      glow.addColorStop(0, IVORY);
      glow.addColorStop(0.24, burst.color);
      glow.addColorStop(1, "transparent");
      ctx.globalAlpha = (0.2 + flash * 0.24) * fade;
      ctx.fillStyle = glow;
      ctx.fillRect(bx - spreadX, waterY, spreadX * 2, waterHeight);

      // Horizontal water-ripple shimmer streaks catching the firework color
      if (!this.reducedMotion) {
        const bars = 6;
        for (let k = 0; k < bars; k += 1) {
          const depth = (k + 0.5) / bars;
          const ry = waterY + depth * waterHeight;
          const phase = now * 0.0042 + k * 1.9 + burst.x * 14;
          const pulse = 0.55 + 0.45 * Math.sin(phase);
          const barW = spreadX * (0.48 + depth * 0.55) * (0.7 + 0.3 * Math.cos(phase * 0.7));
          const driftX = Math.sin(phase * 0.85) * (3 + depth * 6);
          const barH = 1.2 + depth * 1.6;
          ctx.globalAlpha = (0.14 + flash * 0.2) * fade * pulse * (1 - depth * 0.35);
          ctx.fillStyle = k === 1 && flash > 0.3 ? IVORY : burst.color;
          ctx.fillRect(bx - barW * 0.5 + driftX, ry, barW, barH);
        }
      }
    }

    ctx.restore();
  }

  private paint = (now: number): void => {
    this.frameId = 0;
    if (this.destroyed) return;

    this.runCelebration(now);

    if (this.celebrationUntil <= 0 && this.finaleUntil > 0 && now >= this.finaleUntil) {
      this.setFinale(false);
      this.resetRoutine(900);
    }

    this.runRoutine(now);
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    this.bursts = this.bursts.filter((b) => now < b.start + b.ascent + b.life);
    this.confetti = this.confetti.filter((c) => now < c.start + 3200);

    const { waterY, waterHeight } = this.getWaterMetrics();
    const hasSkyLight = this.bursts.length > 0 || Boolean(this.activeTrail || this.fadingTrail);

    ctx.save();
    if (this.waterReflection && waterHeight > 4) {
      ctx.beginPath();
      ctx.rect(0, 0, this.width, waterY + 2);
      ctx.clip();
    }
    ctx.globalCompositeOperation = "lighter";
    for (const burst of this.bursts) {
      this.drawBurst(burst, now);
    }
    this.drawTrail(now);
    ctx.restore();

    if (this.waterReflection && hasSkyLight) {
      this.drawWaterReflection(now, waterY, waterHeight);
    }

    ctx.globalCompositeOperation = "source-over";
    for (const piece of this.confetti) {
      this.drawConfetti(piece, now);
    }
    ctx.globalAlpha = 1;

    if (
      this.autoplay ||
      this.bursts.length > 0 ||
      this.confetti.length > 0 ||
      this.finaleUntil > 0 ||
      this.celebrationUntil > 0 ||
      this.fadingTrail ||
      this.activeTrail
    ) {
      this.scheduleFrame();
    }
  };

  private scheduleFrame(): void {
    if (!this.frameId && !document.hidden && !this.destroyed) {
      this.frameId = requestAnimationFrame(this.paint);
    }
  }
}
