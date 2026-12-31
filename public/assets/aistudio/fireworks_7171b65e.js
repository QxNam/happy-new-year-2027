"use strict";

const canvas = document.querySelector("#sky");
const context = canvas.getContext("2d");
const scene = document.querySelector(".celebration");
const stage = document.querySelector("#celebration");
const drawingSurface = document.querySelector(".drawing-surface");
const launchButton = document.querySelector("#launch");
const finaleButton = document.querySelector("#finale");
const finaleLabel = document.querySelector("#finale-label");
const autoplay = document.querySelector("#auto");
const pace = document.querySelector("#pace");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const gold = "#ffd18b";
const rose = "#ff81ad";
const lavender = "#cba6ff";
const ice = "#9fe5ff";
const ivory = "#fff0c9";
const colors = [gold, rose, lavender, ice];

const volley = [
  [0, 0.24, 0.35, "bloom", gold, 1.1],
  [130, 0.76, 0.31, "ring", rose, 1.05],
  [310, 0.50, 0.21, "willow", ivory, 0.95],
];

const finale = [
  [0, 0.16, 0.35, "ring", gold, 1.28],
  [0, 0.84, 0.35, "ring", rose, 1.28],
  [320, 0.32, 0.22, "bloom", lavender, 1.23],
  [320, 0.68, 0.22, "bloom", ice, 1.23],
  [700, 0.50, 0.20, "heart", rose, 1.35],
  [1130, 0.13, 0.22, "willow", gold, 1.48],
  [1130, 0.87, 0.22, "willow", gold, 1.48],
  [1470, 0.33, 0.36, "ring", lavender, 1.2],
  [1470, 0.67, 0.36, "ring", ice, 1.2],
  [1840, 0.25, 0.24, "bloom", rose, 1.38],
  [1840, 0.75, 0.24, "bloom", rose, 1.38],
  [2130, 0.50, 0.18, "willow", gold, 1.6],
  [2390, 0.11, 0.40, "bloom", gold, 1.18],
  [2390, 0.89, 0.40, "bloom", gold, 1.18],
  [2390, 0.50, 0.32, "ring", ivory, 1.4],
];

const routines = {
  party: {
    duration: 14800,
    cues: [
      [0, [[0, 0.16, 0.29, "bloom", gold, 1.13], [180, 0.84, 0.29, "ring", rose, 1.08]]],
      [1800, [[0, 0.24, 0.24, "willow", lavender, 1.16], [350, 0.76, 0.37, "bloom", ice, 1.05]]],
      [3600, volley],
      [6000, [[0, 0.14, 0.36, "ring", rose, 1.1], [230, 0.86, 0.36, "ring", gold, 1.1]]],
      [8200, finale],
    ],
  },
  gentle: {
    duration: 6700,
    cues: [
      [0, [[0, 0.23, 0.29, "bloom", gold, 0.87]]],
      [2400, [[0, 0.77, 0.30, "willow", rose, 0.93]]],
      [4700, [[0, 0.50, 0.20, "ring", lavender, 0.82]]],
    ],
  },
};

const wishShows = {
  warm: [
    [0, 0.50, 0.21, "heart", gold, 1.3],
    [380, 0.19, 0.29, "willow", gold, 1.1],
    [540, 0.81, 0.29, "willow", rose, 1.1],
  ],
  playful: [
    [0, 0.50, 0.23, "star", gold, 1.2],
    [210, 0.19, 0.31, "ring", ice, 1.07],
    [390, 0.80, 0.29, "bloom", rose, 1.07],
    [560, 0.29, 0.17, "star", lavender, 0.75],
    [730, 0.73, 0.17, "star", ivory, 0.75],
  ],
  formal: [
    [0, 0.50, 0.21, "year", gold, 1.45],
    [380, 0.18, 0.29, "willow", gold, 1.18],
    [380, 0.82, 0.29, "willow", gold, 1.18],
  ],
};

let width = 0;
let height = 0;
let bursts = [];
let confetti = [];
let frame = 0;
let autoStart = 0;
let cueIndex = 0;
let finaleUntil = 0;
let yearPoints;
let drawing = null;
let fadingTrail = null;
let suppressSkyClick = false;

function resize() {
  ({ width, height } = scene.getBoundingClientRect());
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function randomBetween(minimum, maximum) {
  return minimum + Math.random() * (maximum - minimum);
}

function getYearPoints() {
  if (yearPoints) return yearPoints;

  const stamp = document.createElement("canvas");
  stamp.width = 120;
  stamp.height = 44;
  const ink = stamp.getContext("2d");
  ink.font = "bold 42px Georgia";
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.fillText("2027", 60, 22);
  const { data } = ink.getImageData(0, 0, stamp.width, stamp.height);
  yearPoints = [];
  for (let y = 2; y < stamp.height; y += 3) {
    for (let x = 2; x < stamp.width; x += 3) {
      if (data[(y * stamp.width + x) * 4 + 3] > 170) {
        yearPoints.push([(x - 60) / 46, (y - 22) / 46]);
      }
    }
  }
  return yearPoints;
}

function starPoint(index, count) {
  const position = index * 10 / count;
  const side = Math.floor(position);
  const angle = side * Math.PI / 5 - Math.PI / 2;
  const next = angle + Math.PI / 5;
  const radius = side % 2 ? 0.48 : 1;
  const progress = position - side;
  return [
    Math.cos(angle) * radius * (1 - progress) + Math.cos(next) * (1.48 - radius) * progress,
    Math.sin(angle) * radius * (1 - progress) + Math.sin(next) * (1.48 - radius) * progress,
  ];
}

function addBurst(x, y, start, shape, color, scale, source) {
  const calm = reducedMotion.matches;
  const spread = Math.min(1, width / 755 + 0.20) * scale * (calm ? 0.65 : 1);
  const ring = shape === "ring";
  const heart = shape === "heart";
  const willow = shape === "willow";
  const year = shape === "year" ? getYearPoints() : null;
  const star = shape === "star";
  const life = calm ? 720 : willow ? 2460 : year ? 2200 : 1750;
  const count = year?.length ?? Math.round((width < 600 ? 64 : 102) * Math.min(1, spread));
  const particles = Array.from({ length: count }, (_, index) => {
    const angle = index / count * Math.PI * 2 + randomBetween(-0.08, 0.08);
    const speed = (year || star ? 245 : ring || heart ? randomBetween(250, 280) : randomBetween(64, 338)) * spread;
    const sine = Math.sin(angle);
    const cosine = Math.cos(angle);
    const [directionX, directionY] = year ? year[index] : star ? starPoint(index, count) : [
      heart ? sine ** 3 : cosine,
      heart ? -(13 * cosine - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) / 17 : sine,
    ];
    return {
      vx: speed * directionX,
      vy: speed * directionY,
      life: randomBetween(year || star ? 0.84 : 0.55, 1) * life / 1000,
      size: randomBetween(0.65, 2),
      tint: index % 5 ? color : ivory,
      phase: randomBetween(0, Math.PI * 2),
    };
  });

  if (bursts.length >= 30) bursts.shift();
  bursts.push({
    x, y, start, shape, color, source, life, particles, calm,
    ascent: calm ? 0 : randomBetween(410, 590),
    originOffset: randomBetween(-0.075, 0.075),
    gravity: willow ? 44 : year ? 12 : 30,
    trail: willow ? 0.22 : 0.12,
  });
}

function addConfetti(start, source) {
  if (reducedMotion.matches) return;
  const count = width < 600 ? 42 : 70;
  for (let index = 0; index < count; index += 1) {
    confetti.push({
      source,
      start: start + randomBetween(0, 950),
      x: Math.random(),
      drift: randomBetween(-0.13, 0.13),
      fall: randomBetween(0.24, 0.51),
      phase: randomBetween(0, Math.PI * 2),
      size: randomBetween(2, 5),
      color: colors[index % colors.length],
    });
  }

  confetti = confetti.slice(-count * 2);
}

function enqueue(cues, start, source) {
  const limitedCues = reducedMotion.matches && cues === finale ? cues.slice(0, 5) : cues;
  for (const [delay, x, y, shape, color, scale] of limitedCues) {
    addBurst(x, y, start + delay, shape, color, scale, source);
  }

  if (cues === finale) addConfetti(start + 1050, source);
}

function drawRocket(burst, time, x, y) {
  const progress = time / burst.ascent;
  const originY = Math.max(height * 0.88, y + 24);
  const originX = x + width * burst.originOffset;
  const tailProgress = Math.max(0, progress - 0.16);
  const rocketX = x + (originX - x) * (1 - progress) ** 2;
  const rocketY = y + (originY - y) * (1 - progress) ** 1.5;
  const tailX = x + (originX - x) * (1 - tailProgress) ** 2;
  const tailY = y + (originY - y) * (1 - tailProgress) ** 1.5;
  const glow = context.createLinearGradient(rocketX, rocketY, tailX, tailY + 1);
  glow.addColorStop(0, ivory);
  glow.addColorStop(0.24, burst.color);
  glow.addColorStop(1, "transparent");
  context.globalAlpha = 0.95;
  context.strokeStyle = glow;
  context.lineWidth = 2.2;
  context.beginPath();
  context.moveTo(rocketX, rocketY);
  context.lineTo(tailX, tailY + 1);
  context.stroke();
}

function drawBurst(burst, now) {
  const { start, ascent, particles, color, calm, gravity, trail } = burst;
  const elapsed = now - start;
  if (elapsed < 0) return;

  const x = burst.x * width;
  const y = burst.y * height;
  if (elapsed < ascent) {
    drawRocket(burst, elapsed, x, y);
    return;
  }

  const age = (elapsed - ascent) / 1000;
  const travel = time => (1 - Math.exp(-1.75 * time)) / 1.75;
  const distance = travel(age);
  const tailAge = Math.max(0, age - trail);
  const tailDistance = travel(tailAge);
  const drop = calm ? 0 : gravity * age * age;
  const tailDrop = calm ? 0 : gravity * tailAge * tailAge;

  if (age < 0.34 && !calm) {
    const radius = 22 + age * 250;
    const halo = context.createRadialGradient(x, y, 0, x, y, radius);
    halo.addColorStop(0, ivory);
    halo.addColorStop(0.2, color);
    halo.addColorStop(1, "transparent");
    context.globalAlpha = 0.25 * (1 - age / 0.34) ** 2;
    context.fillStyle = halo;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  for (const particle of particles) {
    if (age >= particle.life) continue;
    const fade = (1 - age / particle.life) ** 1.2;
    const shimmer = calm ? 1 : 0.73 + 0.27 * Math.cos(age * 14 + particle.phase);
    const px = x + particle.vx * distance;
    const py = y + particle.vy * distance + drop;

    context.globalAlpha = fade * 0.77;
    context.strokeStyle = particle.tint;
    context.lineWidth = particle.size;
    context.beginPath();
    context.moveTo(x + particle.vx * tailDistance, y + particle.vy * tailDistance + tailDrop);
    context.lineTo(px, py);
    context.stroke();

    context.globalAlpha = fade * shimmer;
    context.fillStyle = particle.tint;
    context.fillRect(px, py, particle.size * 1.4, particle.size * 1.4);
  }
}

function drawConfetti(piece, now) {
  const age = (now - piece.start) / 1000;
  if (age < 0) return;
  const x = width * (piece.x + piece.drift * age) + 13 * Math.sin(age * 2 + piece.phase);
  const y = height * (piece.fall * age - 0.04);
  context.save();
  context.translate(x, y);
  context.rotate(piece.phase + age * 2.3);
  context.globalAlpha = Math.min(0.74, age * 2, (3.2 - age) * 2);
  context.fillStyle = piece.color;
  context.fillRect(-piece.size / 2, -1, piece.size, 2 + Math.abs(Math.sin(age * 5 + piece.phase)));
  context.restore();
}

function getSkyPoint(event) {
  const bounds = scene.getBoundingClientRect();
  return {
    x: Math.min(1, Math.max(0, (event.clientX - bounds.left) / width)),
    y: Math.min(1, Math.max(0, (event.clientY - bounds.top) / height)),
  };
}

function drawTrail(now) {
  if (fadingTrail && now >= fadingTrail.end) fadingTrail = null;
  const points = drawing?.points || fadingTrail?.points;
  if (!points || points.length < 2) return;

  context.globalAlpha = drawing ? 0.86 : Math.max(0, (fadingTrail.end - now) / 440);
  context.strokeStyle = gold;
  context.lineWidth = 2.5;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(points[0].x * width, points[0].y * height);
  for (const point of points.slice(1)) context.lineTo(point.x * width, point.y * height);
  context.stroke();
}

function appendDrawingPoint(event) {
  const point = getSkyPoint(event);
  const last = drawing.points.at(-1);
  if (Math.hypot((point.x - last.x) * width, (point.y - last.y) * height) < 13) return;
  drawing.points.push(point);
  if (drawing.points.length > 90) drawing.points.splice(1, 1);
}

function finishDrawing(event, launch) {
  if (!drawing || drawing.pointer !== event.pointerId) return;

  if (launch) appendDrawingPoint(event);
  const { points } = drawing;
  drawing = null;
  if (launch && points.length > 1) {
    suppressSkyClick = true;
    const calm = reducedMotion.matches;
    const now = performance.now();
    const count = Math.min(points.length, calm ? 3 : 8);
    for (let index = 0; index < count; index += 1) {
      const point = points[Math.round(index * (points.length - 1) / (count - 1))];
      addBurst(point.x, point.y, now + index * 80, "bloom", colors[index % colors.length], 0.55, "drawn");
    }
    if (!calm) fadingTrail = { points, end: now + 440 };
  }
  scheduleFrame();
}

function clearEffects(source) {
  bursts = bursts.filter(burst => burst.source !== source);
  confetti = confetti.filter(piece => piece.source !== source);
}

function resetRoutine(delay = 250) {
  cueIndex = 0;
  autoStart = performance.now() + delay;
}

function runRoutine(now) {
  if (!autoplay.checked || finaleUntil) return;

  const routine = routines[pace.value];
  if (now >= autoStart + routine.duration) {
    autoStart = now;
    cueIndex = 0;
  }

  const cue = routine.cues[cueIndex];
  if (cue && now >= autoStart + cue[0]) {
    enqueue(cue[1], now, "auto");
    cueIndex += 1;
  }
}

function setFinale(active) {
  finaleUntil = active ? performance.now() + (reducedMotion.matches ? 1900 : 5300) : 0;
  finaleButton.setAttribute("aria-pressed", String(active));
  finaleLabel.textContent = active ? "Dừng cao trào" : "Màn cao trào";
  scene.toggleAttribute("data-finale", active);
}

function paint(now) {
  frame = 0;
  if (finaleUntil && now >= finaleUntil) {
    setFinale(false);
    resetRoutine(900);
  }

  runRoutine(now);
  context.clearRect(0, 0, width, height);

  bursts = bursts.filter(burst => now < burst.start + burst.ascent + burst.life);
  confetti = confetti.filter(piece => now < piece.start + 3200);
  context.globalCompositeOperation = "lighter";
  for (const burst of bursts) drawBurst(burst, now);
  drawTrail(now);
  context.globalCompositeOperation = "source-over";
  for (const piece of confetti) drawConfetti(piece, now);
  context.globalAlpha = 1;

  if (autoplay.checked || bursts.length || confetti.length || finaleUntil || fadingTrail) scheduleFrame();
}

function scheduleFrame() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
}

function applyMotionPreference() {
  autoplay.checked = !reducedMotion.matches;
  pace.disabled = !autoplay.checked;
  setFinale(false);
  bursts = [];
  confetti = [];
  fadingTrail = null;
  resetRoutine(450);
  scheduleFrame();
}

if (context) {
  resize();
  new ResizeObserver(resize).observe(scene);
  applyMotionPreference();
  reducedMotion.addEventListener("change", applyMotionPreference);

  autoplay.addEventListener("change", () => {
    pace.disabled = !autoplay.checked;
    clearEffects("auto");
    resetRoutine();
    scheduleFrame();
  });

  pace.addEventListener("change", () => {
    clearEffects("auto");
    resetRoutine();
    scheduleFrame();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      return;
    }

    clearEffects("auto");
    resetRoutine(450);
    scheduleFrame();
  });

  stage.addEventListener("click", event => {
    if (event.target === drawingSurface && suppressSkyClick) {
      suppressSkyClick = false;
      return;
    }
    if (event.target.closest("button, .wish-reveal") || window.getSelection()?.toString()) return;
    const { x, y } = getSkyPoint(event);
    const color = colors[Math.floor(Math.random() * colors.length)];
    addBurst(x, y, performance.now(), "bloom", color, 1.08, "manual");
    scheduleFrame();
  });

  drawingSurface.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressSkyClick = false;
    fadingTrail = null;
    drawing = { pointer: event.pointerId, points: [getSkyPoint(event)] };
    drawingSurface.setPointerCapture(event.pointerId);
    scheduleFrame();
  });

  drawingSurface.addEventListener("pointermove", event => {
    if (!drawing || drawing.pointer !== event.pointerId) return;
    appendDrawingPoint(event);
    scheduleFrame();
  });

  drawingSurface.addEventListener("pointerup", event => finishDrawing(event, true));
  drawingSurface.addEventListener("pointercancel", event => finishDrawing(event, false));
  drawingSurface.addEventListener("lostpointercapture", event => finishDrawing(event, false));

  document.addEventListener("wish:launch", event => {
    clearEffects("wish");
    const now = performance.now();
    enqueue(wishShows[event.detail], now, "wish");
    if (event.detail === "playful") addConfetti(now + 450, "wish");
    scheduleFrame();
  });

  launchButton.addEventListener("click", () => {
    enqueue(volley, performance.now(), "manual");
    scheduleFrame();
  });

  finaleButton.addEventListener("click", () => {
    if (finaleUntil) {
      setFinale(false);
      clearEffects("finale");
      resetRoutine(900);
    } else {
      clearEffects("auto");
      setFinale(true);
      enqueue(finale, performance.now(), "finale");
    }
    scheduleFrame();
  });
} else {
  for (const control of [launchButton, finaleButton, autoplay, pace]) control.disabled = true;
}
