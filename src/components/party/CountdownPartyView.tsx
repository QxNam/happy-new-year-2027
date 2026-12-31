import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Coffee,
  Drum,
  Flame,
  Flower2,
  Gamepad2,
  MessageCircle,
  Music,
  Send,
  Share2,
  Smartphone,
  Sparkles,
  Timer,
  Users,
  Wand2,
  X,
} from "lucide-react";
import {
  clampPlazaPosition,
  DEFAULT_ROOM_ID,
  MAX_CHAT_LENGTH,
  PLAYER_SPEED,
  QUICK_COUNTDOWN_MS,
  ROOM_FIREWORK_GOAL,
} from "../../shared/partyTypes";
import type {
  FireworkOrb,
  PartyChatMessage,
  PartyClientEvent,
  PartyFinaleSummary,
  PartyPhase,
  PartyServerEvent,
} from "../../shared/partyTypes";
import {
  formatMmSs,
  getMidnightCelebrationRemainingMs,
  MIDNIGHT_CELEBRATION_DURATION_MS,
  NEW_YEAR_2027_UTC_MS,
} from "../../utils/countdown";
import type { FireworksEngine } from "../../utils/fireworksEngine";
import { useMobileGameLayout } from "../../utils/useMobileGameLayout";
import { TouchDrivePad } from "../traffic/TouchDrivePad";
import { PartyJoinCard, type PartyJoinProfile } from "./PartyJoinCard";
import {
  computePlazaLayout,
  drawAvatar,
  drawFireworkOrb,
  drawFloatingPopups,
  drawFlyingSkyWishes,
  drawPickupEffect,
  drawPlazaBackdrop,
  drawPlazaPetals,
  drawPlazaShockwaves,
  drawPlazaStation,
  drawSkyLanterns,
  findNearbyStation,
  hitTestPlazaStation,
  PLAZA_STATIONS,
  screenToWorld,
  type FloatingPlazaPopup,
  type FlyingSkyWish,
  type PickupEffect,
  type PlazaPetal,
  type PlazaShockwave,
  type PlazaStationAnimState,
  type PlazaStationId,
  type RenderPlayer,
  type SkyLantern,
} from "./partyDraw";

interface CountdownPartyViewProps {
  engineRef: React.MutableRefObject<FireworksEngine | null>;
  initialRoomId?: string;
  initialName?: string;
  autoJoinProfile?: (PartyJoinProfile & { initialFireworks?: number }) | null;
  onJoinedChange?: (joined: boolean) => void;
  onExit: () => void;
  onPlayBurstSound?: (scale: number) => void;
  onPlayPickupSound?: () => void;
  onPlayCheerSound?: () => void;
}

interface MisaDrinkOption {
  id: string;
  name: string;
  desc: string;
  accent: string;
}

interface FortuneSlip {
  code: string;
  title: string;
  tag: string;
  blessing: string;
  chatShare: string;
}

const QUICK_PHRASES = ["Chúc mừng năm mới!", "Đẹp quá!", "Cà phê MISA ngon tuyệt!", "Cùng nhảy nào!"];

const MISA_DRINKS: readonly MisaDrinkOption[] = [
  {
    id: "caphe-trung",
    name: "Cà phê trứng Hà Nội",
    desc: "Béo mịn chuẩn phố cổ · +38% tốc độ",
    accent: "#ffd166",
  },
  {
    id: "caphe-sua",
    name: "Cà phê sữa đá",
    desc: "Đậm đà tỉnh táo · +38% tốc độ",
    accent: "#f4b965",
  },
  {
    id: "bac-xiu",
    name: "Bạc xỉu nóng",
    desc: "Ngọt dịu ấm tay · +38% tốc độ",
    accent: "#ffe5b4",
  },
  {
    id: "tra-dao",
    name: "Trà đào cam sả",
    desc: "Thanh mát khai xuân · +38% tốc độ",
    accent: "#ff99b8",
  },
];

const LANTERN_WISHES = [
  "Bình an",
  "Tài lộc",
  "Đỗ đạt",
  "Hạnh phúc",
  "Sức khỏe",
  "Vạn sự như ý",
] as const;

const NEW_YEAR_SKY_WISHES = [
  "Chúc Mừng Năm Mới 2027!",
  "An Khang Thịnh Vượng · Vạn Sự Như Ý",
  "Sức Khỏe Dồi Dào · Bình An Trọn Vẹn",
  "Tấn Tài Tấn Lộc · Phát Đạt Quanh Năm",
  "Gia Đình Hạnh Phúc · Sum Vầy Ấm Áp",
  "Công Thành Danh Toại · Bứt Phá 2027",
  "Tiền Vào Như Nước · Lộc Xuân Đầy Nhà",
  "Cung Chúc Tân Xuân · Đinh Mùi Đại Cát",
  "Thuận Buồm Xuôi Gió · Mọi Việc Hanh Thông",
  "Hạnh Phúc Ngập Tràn · Cười Tươi Cả Năm",
  "Tình Duyên Viên Mãn · Yêu Thương Đong Đầy",
  "Học Hành Tấn Tới · Thi Cử Đỗ Đạt",
  "Chào 2027 Rực Rỡ Pháo Hoa Hồ Gươm!",
  "Mọi Muộn Phiền 2026 Bay Đi Hết Nhé!",
  "Năm Mới Bình An · Gặp Toàn Điều May Mắn",
  "Chúc Cả Quảng Trường Một Năm Đỉnh Cao!",
] as const;

const SKY_WISH_ACCENTS = ["#ffd586", "#ff99c2", "#7de8ff", "#d4b3ff", "#ffe9ad"] as const;

const FORTUNE_SLIPS: readonly FortuneSlip[] = [
  {
    code: "QUẺ SỐ 01",
    title: "Đại Cát Khai Xuân",
    tag: "Vạn sự hanh thông",
    blessing: "Năm 2027 mở ra rực rỡ như pháo hoa Hồ Gươm. Việc khó tự hóa dễ, cơ hội lớn gõ cửa ngay đầu xuân!",
    chatShare: "Vừa gieo được Quẻ Đại Cát Khai Xuân 2027! Chúc cả phòng vạn sự hanh thông!",
  },
  {
    code: "QUẺ SỐ 06",
    title: "Tài Lộc Gõ Cửa",
    tag: "Tiền vào như nước",
    blessing: "Ví luôn rủng rỉnh, dự án trôi chảy, thưởng Tết và lộc xuân 2027 nối đuôi nhau ghé thăm.",
    chatShare: "Gieo trúng Quẻ Tài Lộc Gõ Cửa 2027! Chia lộc may mắn cho cả quảng trường!",
  },
  {
    code: "QUẺ SỐ 08",
    title: "Đào Hoa Rực Rỡ",
    tag: "Tình duyên ngọt ngào",
    blessing: "Người thương luôn kề bên, người độc thân sớm gặp chân ái ngay dưới ánh đèn xuân ấm áp.",
    chatShare: "Hái được Quẻ Đào Hoa Rực Rỡ tại cây đào Hồ Gươm!",
  },
  {
    code: "QUẺ SỐ 09",
    title: "Thăng Tiến Vượt Bậc",
    tag: "Công danh sáng lạn",
    blessing: "Nỗ lực bền bỉ cuối cùng cũng đơm hoa kết trái. Năm mới tăng tốc mạnh mẽ, bước lên nấc thang mới.",
    chatShare: "Xin được Quẻ Thăng Tiến Vượt Bậc 2027! Chúc mọi người cùng bứt phá!",
  },
  {
    code: "QUẺ SỐ 12",
    title: "Bình An Trọn Vẹn",
    tag: "Gia đạo êm ấm",
    blessing: "Sức khỏe dồi dào, tâm trí thảnh thơi, gia đình sum vầy tiếng cười suốt bốn mùa 2027.",
    chatShare: "Nhận được Quẻ Bình An Trọn Vẹn — chúc mọi nhà năm mới an khang!",
  },
  {
    code: "QUẺ SỐ 16",
    title: "Quý Nhân Phù Trợ",
    tag: "Đồng đội tuyệt vời",
    blessing: "Đi đến đâu cũng gặp người tử tế sẵn lòng nâng đỡ, hợp tác ăn ý và mang lại nhiều niềm vui.",
    chatShare: "Rút trúng Quẻ Quý Nhân Phù Trợ 2027 tại quảng trường giao thừa!",
  },
  {
    code: "QUẺ SỐ 18",
    title: "Du Hí Bốn Phương",
    tag: "Trải nghiệm ngập tràn",
    blessing: "Năm 2027 đầy ắp những chuyến đi đáng nhớ, đồ ăn ngon và khoảnh khắc cháy hết mình bên bạn bè.",
    chatShare: "Gieo được Quẻ Du Hí Bốn Phương 2027 — chuẩn bị xách ba lô thôi!",
  },
  {
    code: "QUẺ SỐ 27",
    title: "Lộc Cà Phê MISA",
    tag: "Tỉnh táo cả năm",
    blessing: "Robot MISA phù hộ bạn cả năm 2027 tràn đầy năng lượng, deadline qua vèo vèo, niềm vui đong đầy!",
    chatShare: "Trúng Quẻ Lộc Cà Phê MISA 2027! Qua quầy MISA làm một ly nào mọi người!",
  },
];

const COFFEE_BUFF_DURATION_MS = 15_000;
const SPARKLER_DURATION_MS = 18_000;
const MISA_BREW_DURATION_MS = 1500;
const CAFFEINE_SPEED_MULTIPLIER = 1.38;

export function CountdownPartyView({
  engineRef,
  initialRoomId = DEFAULT_ROOM_ID,
  initialName = "",
  autoJoinProfile = null,
  onJoinedChange,
  onExit,
  onPlayBurstSound,
  onPlayPickupSound,
  onPlayCheerSound,
}: CountdownPartyViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const profileRef = useRef<(PartyJoinProfile & { initialFireworks?: number }) | null>(null);
  const autoJoinSentRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const unmountedRef = useRef(false);
  const { isLandscapePhone, isPortraitPhone, isMobileLayout, requestLandscapeMode } =
    useMobileGameLayout();
  const [rotateTipDismissed, setRotateTipDismissed] = useState(false);
  const [showDesktopPad, setShowDesktopPad] = useState(false);

  // Real-time simulation state stored in refs for silky 60fps canvas loop
  const playersRef = useRef<Map<string, RenderPlayer>>(new Map());
  const orbsRef = useRef<Map<string, FireworkOrb>>(new Map());
  const pickupsRef = useRef<PickupEffect[]>([]);
  const selfIdRef = useRef<string | null>(null);
  const targetPosRef = useRef<{ x: number; y: number } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const joystickVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastNearbyStationRef = useRef<PlazaStationId | null>(null);
  const lastMoveEmitRef = useRef(0);
  const phaseRef = useRef<PartyPhase>("gathering");
  const serverOffsetRef = useRef(0);

  // Plaza fun stations & live visual effects
  const stationAnimRef = useRef<PlazaStationAnimState>({
    misa: {
      brewingDrink: null,
      brewStartedAt: 0,
      brewDurationMs: MISA_BREW_DURATION_MS,
      lastServedDrink: null,
      lastServedAt: 0,
    },
    drumHitAt: -9999,
    treeShakeAt: -9999,
    lanternLaunchAt: -9999,
    sparklerPickAt: -9999,
    hoveredStation: null,
    nearbyStation: null,
  });
  const skyLanternsRef = useRef<SkyLantern[]>([]);
  const lanternSeqRef = useRef(1);
  const wishIdxRef = useRef(0);
  const skyWishesRef = useRef<FlyingSkyWish[]>([]);
  const skyWishSeqRef = useRef(1);
  const skyWishCursorRef = useRef(0);
  const celebrationEndsAtRef = useRef(0);
  const nextWishSpawnAtRef = useRef(0);
  const nextCelebrationLanternAtRef = useRef(0);
  const realMidnightTriggeredRef = useRef(false);
  const shockwavesRef = useRef<PlazaShockwave[]>([]);
  const petalsRef = useRef<PlazaPetal[]>([]);
  const popupsRef = useRef<FloatingPlazaPopup[]>([]);
  const brewTimerRef = useRef<number | null>(null);
  const coffeeUntilRef = useRef(0);
  const sparklerUntilRef = useRef(0);

  const soundCbRef = useRef(onPlayBurstSound);
  soundCbRef.current = onPlayBurstSound;
  const pickupSoundRef = useRef(onPlayPickupSound);
  pickupSoundRef.current = onPlayPickupSound;
  const cheerSoundRef = useRef(onPlayCheerSound);
  cheerSoundRef.current = onPlayCheerSound;

  const [joined, setJoined] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [roomId, setRoomId] = useState(initialRoomId);
  const [playerCount, setPlayerCount] = useState(0);
  const [collectedTotal, setCollectedTotal] = useState(0);
  const [goal, setGoal] = useState(ROOM_FIREWORK_GOAL);
  const [phase, setPhase] = useState<PartyPhase>("gathering");
  const [countdownEndsAt, setCountdownEndsAt] = useState<number | null>(null);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [finale, setFinale] = useState<PartyFinaleSummary | null>(null);
  const [dancing, setDancing] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<PartyChatMessage[]>([]);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);

  // Interactive plaza activities UI state
  const [activePanel, setActivePanel] = useState<"misa" | "fortune" | null>(null);
  const [misaBrewingDrink, setMisaBrewingDrink] = useState<string | null>(null);
  const [currentFortune, setCurrentFortune] = useState<FortuneSlip | null>(null);
  const [coffeeBuffSec, setCoffeeBuffSec] = useState(0);
  const [coffeeDrinkLabel, setCoffeeDrinkLabel] = useState<string | null>(null);
  const [sparklerSec, setSparklerSec] = useState(0);
  const [lanternCount, setLanternCount] = useState(0);
  const [nearbyStation, setNearbyStation] = useState<PlazaStationId | null>(null);
  const [realCountdownSec, setRealCountdownSec] = useState<number | null>(null);
  const [celebrationRemainingSec, setCelebrationRemainingSec] = useState(0);

  const sendEvent = useCallback((event: PartyClientEvent) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    }
  }, []);

  const syncPlayerCount = useCallback(() => {
    setPlayerCount(playersRef.current.size);
  }, []);

  const addPopup = useCallback((x: number, y: number, text: string, color = "#ffda9a") => {
    popupsRef.current.push({
      x,
      y,
      text,
      color,
      startedAt: performance.now(),
      durationMs: 1850,
    });
  }, []);

  const walkToStation = useCallback((stationId: PlazaStationId) => {
    const station = PLAZA_STATIONS.find((s) => s.id === stationId);
    if (!station) return;
    targetPosRef.current = clampPlazaPosition(station.x, station.y + 42);
  }, []);

  const launchSkyLantern = useCallback(
    (wishOverride?: string) => {
      const canvas = canvasRef.current;
      const now = performance.now();
      const width = canvas ? canvas.getBoundingClientRect().width : window.innerWidth;
      const height = canvas ? canvas.getBoundingClientRect().height : window.innerHeight;
      const layout = computePlazaLayout(width, height);
      const station = PLAZA_STATIONS.find((s) => s.id === "sky_lantern")!;
      const screenX = layout.offsetX + station.x * layout.scaleX + (Math.random() - 0.5) * 44;
      const screenY = layout.offsetY + (station.y - 30) * layout.scaleY;

      const wish = wishOverride ?? LANTERN_WISHES[wishIdxRef.current % LANTERN_WISHES.length];
      wishIdxRef.current += 1;

      skyLanternsRef.current.push({
        id: lanternSeqRef.current++,
        screenX,
        screenY,
        vy: 30 + Math.random() * 14,
        drift: (Math.random() - 0.5) * 9,
        scale: 0.92 + Math.random() * 0.28,
        swayPhase: Math.random() * Math.PI * 2,
        wish,
        bornAt: now,
      });
      if (skyLanternsRef.current.length > 28) {
        skyLanternsRef.current.shift();
      }

      stationAnimRef.current.lanternLaunchAt = now;
      setLanternCount((c) => c + 1);
      addPopup(station.x, station.y - 12, `🏮 Đèn trời: ${wish}`, "#ffd28a");
      pickupSoundRef.current?.();
    },
    [addPopup]
  );

  const spawnFlyingSkyWish = useCallback(
    (customText?: string, author?: string, startYOffset = 0) => {
      const canvas = canvasRef.current;
      const now = performance.now();
      const width = canvas ? canvas.getBoundingClientRect().width : window.innerWidth;
      const height = canvas ? canvas.getBoundingClientRect().height : window.innerHeight;
      const layout = computePlazaLayout(width, height);
      const idx = skyWishCursorRef.current++;
      const text = customText ?? NEW_YEAR_SKY_WISHES[idx % NEW_YEAR_SKY_WISHES.length];
      const accent = SKY_WISH_ACCENTS[idx % SKY_WISH_ACCENTS.length];
      const laneFraction = [0.22, 0.78, 0.5, 0.34, 0.66, 0.18, 0.82][idx % 7];
      const jitter = (Math.random() - 0.5) * Math.min(90, width * 0.08);
      const screenX = Math.max(120, Math.min(width - 120, width * laneFraction + jitter));
      const screenY = Math.max(120, layout.offsetY - 12 - startYOffset);

      skyWishesRef.current.push({
        id: skyWishSeqRef.current++,
        screenX,
        screenY,
        vy: 30 + Math.random() * 14,
        drift: (Math.random() - 0.5) * 10,
        swayPhase: Math.random() * Math.PI * 2,
        text,
        author,
        accent,
        scale: width < 640 ? 0.86 : 0.96 + Math.random() * 0.12,
        bornAt: now,
      });
      if (skyWishesRef.current.length > 26) {
        skyWishesRef.current.shift();
      }
    },
    []
  );

  const startTenMinuteCelebration = useCallback(
    (durationMs = MIDNIGHT_CELEBRATION_DURATION_MS) => {
      const now = performance.now();
      const safeDuration = Math.max(5_000, durationMs);
      const targetEnd = now + safeDuration;
      celebrationEndsAtRef.current = Math.max(celebrationEndsAtRef.current, targetEnd);
      nextWishSpawnAtRef.current = now + 900;
      nextCelebrationLanternAtRef.current = now + 2600;
      setCelebrationRemainingSec(Math.ceil((celebrationEndsAtRef.current - now) / 1000));

      engineRef.current?.startMidnightCelebration(safeDuration);
      soundCbRef.current?.(1.4);
      cheerSoundRef.current?.();

      // Immediate festive burst of New Year wishes soaring into the Hồ Gươm night sky
      for (let i = 0; i < 5; i += 1) {
        spawnFlyingSkyWish(undefined, undefined, i * 44);
      }
    },
    [engineRef, spawnFlyingSkyWish]
  );

  const stopTenMinuteCelebration = useCallback(() => {
    celebrationEndsAtRef.current = 0;
    setCelebrationRemainingSec(0);
    engineRef.current?.stopMidnightCelebration();
  }, [engineRef]);

  const strikeFestivalDrum = useCallback(() => {
    const now = performance.now();
    const station = PLAZA_STATIONS.find((s) => s.id === "festival_drum")!;
    stationAnimRef.current.drumHitAt = now;
    shockwavesRef.current.push(
      {
        x: station.x,
        y: station.y + 6,
        color: "#ffd685",
        startedAt: now,
        durationMs: 950,
        maxRadius: 210,
      },
      {
        x: station.x,
        y: station.y + 6,
        color: "#ff7ba9",
        startedAt: now + 90,
        durationMs: 850,
        maxRadius: 150,
      }
    );
    addPopup(station.x, station.y - 18, "🥁 TÙNG! TÙNG! KHAI XUÂN!", "#ffe39f");
    engineRef.current?.launchColoredBurst(
      0.24 + Math.random() * 0.52,
      0.16 + Math.random() * 0.16,
      "#ffd685",
      1.15
    );
    soundCbRef.current?.(0.95);
  }, [addPopup, engineRef]);

  const equipSparkler = useCallback(() => {
    const now = performance.now();
    const station = PLAZA_STATIONS.find((s) => s.id === "sparkler_box")!;
    stationAnimRef.current.sparklerPickAt = now;
    sparklerUntilRef.current = now + SPARKLER_DURATION_MS;
    const self = selfIdRef.current ? playersRef.current.get(selfIdRef.current) : undefined;
    if (self) {
      self.sparklerUntil = sparklerUntilRef.current;
    }
    setSparklerSec(Math.ceil(SPARKLER_DURATION_MS / 1000));
    addPopup(station.x, station.y - 14, "✨ Cầm pháo bông lấp lánh!", "#ffb2d6");
    pickupSoundRef.current?.();
  }, [addPopup]);

  const drawFortune = useCallback(() => {
    const now = performance.now();
    const station = PLAZA_STATIONS.find((s) => s.id === "fortune_tree")!;
    stationAnimRef.current.treeShakeAt = now;

    // Burst drifting Hanoi peach blossom petals
    const palette = ["#ff8ab3", "#ffa8c7", "#ffd2e2", "#ffda9a"];
    for (let i = 0; i < 20; i += 1) {
      petalsRef.current.push({
        x: station.x + (Math.random() - 0.5) * 90,
        y: station.y - 45 - Math.random() * 45,
        vx: (Math.random() - 0.5) * 65,
        vy: 18 + Math.random() * 34,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4.5,
        size: 3.5 + Math.random() * 3,
        color: palette[i % palette.length],
        bornAt: now,
        lifeMs: 1700 + Math.random() * 900,
      });
    }

    const pick = FORTUNE_SLIPS[Math.floor(Math.random() * FORTUNE_SLIPS.length)];
    setCurrentFortune(pick);
    setActivePanel("fortune");
    addPopup(station.x, station.y - 26, `🌸 ${pick.title}`, "#ffb4cf");
    cheerSoundRef.current?.();
  }, [addPopup]);

  const orderMisaDrink = useCallback(
    (drink: MisaDrinkOption) => {
      if (misaBrewingDrink) return;
      const now = performance.now();
      const station = PLAZA_STATIONS.find((s) => s.id === "misa_cafe")!;
      walkToStation("misa_cafe");

      stationAnimRef.current.misa.brewingDrink = drink.name;
      stationAnimRef.current.misa.brewStartedAt = now;
      stationAnimRef.current.misa.brewDurationMs = MISA_BREW_DURATION_MS;
      setMisaBrewingDrink(drink.name);
      pickupSoundRef.current?.();

      if (brewTimerRef.current !== null) {
        window.clearTimeout(brewTimerRef.current);
      }

      brewTimerRef.current = window.setTimeout(() => {
        if (unmountedRef.current) return;
        const doneAt = performance.now();
        stationAnimRef.current.misa.brewingDrink = null;
        stationAnimRef.current.misa.lastServedDrink = drink.name;
        stationAnimRef.current.misa.lastServedAt = doneAt;
        setMisaBrewingDrink(null);

        coffeeUntilRef.current = doneAt + COFFEE_BUFF_DURATION_MS;
        const self = selfIdRef.current ? playersRef.current.get(selfIdRef.current) : undefined;
        if (self) {
          self.coffeeDrink = drink.name;
          self.coffeeUntil = coffeeUntilRef.current;
        }
        setCoffeeDrinkLabel(drink.name);
        setCoffeeBuffSec(Math.ceil(COFFEE_BUFF_DURATION_MS / 1000));
        setActivePanel(null);
        addPopup(station.x, station.y - 20, `☕ MISA mời ${drink.name}! (+38% tốc độ)`, "#67e8f9");
        cheerSoundRef.current?.();
      }, MISA_BREW_DURATION_MS);
    },
    [addPopup, misaBrewingDrink, walkToStation]
  );

  const triggerStationAction = useCallback(
    (stationId: PlazaStationId) => {
      walkToStation(stationId);
      if (stationId === "misa_cafe") {
        setActivePanel((prev) => (prev === "misa" ? null : "misa"));
        return;
      }
      if (stationId === "festival_drum") {
        strikeFestivalDrum();
        return;
      }
      if (stationId === "sky_lantern") {
        launchSkyLantern();
        return;
      }
      if (stationId === "sparkler_box") {
        equipSparkler();
        return;
      }
      if (stationId === "fortune_tree") {
        drawFortune();
      }
    },
    [drawFortune, equipSparkler, launchSkyLantern, strikeFestivalDrum, walkToStation]
  );

  const handleServerEvent = useCallback(
    (event: PartyServerEvent) => {
      if (event.type === "init") {
        selfIdRef.current = event.selfId;
        serverOffsetRef.current = event.room.serverTime - Date.now();
        setRoomId(event.room.roomId);
        setCollectedTotal(event.room.collectedTotal);
        setGoal(event.room.goal);
        setPhase(event.room.phase);
        phaseRef.current = event.room.phase;
        setCountdownEndsAt(event.room.countdownEndsAt);
        setFinale(event.room.finale);
        setMessages(event.room.messages);

        const nextPlayers = new Map<string, RenderPlayer>();
        for (const p of event.room.players) {
          nextPlayers.set(p.id, { ...p, renderX: p.x, renderY: p.y, moving: false });
          if (p.id === event.selfId) {
            setDancing(p.dancing);
          }
        }
        playersRef.current = nextPlayers;

        const nextOrbs = new Map<string, FireworkOrb>();
        for (const orb of event.room.orbs) {
          nextOrbs.set(orb.id, orb);
        }
        orbsRef.current = nextOrbs;

        syncPlayerCount();
        setJoined(true);
        setConnecting(false);
        setError("");
        return;
      }

      if (event.type === "player:joined") {
        if (!playersRef.current.has(event.player.id)) {
          playersRef.current.set(event.player.id, {
            ...event.player,
            renderX: event.player.x,
            renderY: event.player.y,
            moving: false,
          });
          syncPlayerCount();
        }
        return;
      }

      if (event.type === "player:left") {
        if (playersRef.current.delete(event.playerId)) {
          syncPlayerCount();
        }
        return;
      }

      if (event.type === "player:moved") {
        if (event.playerId === selfIdRef.current) return;
        const player = playersRef.current.get(event.playerId);
        if (player) {
          player.x = event.x;
          player.y = event.y;
          player.facing = event.facing;
        }
        return;
      }

      if (event.type === "player:dance") {
        const player = playersRef.current.get(event.playerId);
        if (player) {
          player.dancing = event.dancing;
        }
        if (event.playerId === selfIdRef.current) {
          setDancing(event.dancing);
        }
        return;
      }

      if (event.type === "chat:new") {
        const player = playersRef.current.get(event.message.playerId);
        if (player) {
          player.chatText = event.message.text;
          player.chatAt = performance.now();
        }
        setMessages((prev) => {
          if (prev.some((m) => m.id === event.message.id)) return prev;
          return [...prev.slice(-29), event.message];
        });
        if (performance.now() < celebrationEndsAtRef.current) {
          spawnFlyingSkyWish(event.message.text, event.message.name);
        }
        return;
      }

      if (event.type === "firework:collected") {
        if (orbsRef.current.delete(event.orbId)) {
          pickupsRef.current.push({
            x: event.x,
            y: event.y,
            tint: event.tint,
            startedAt: performance.now(),
          });
          const collector = playersRef.current.get(event.playerId);
          if (collector) {
            collector.fireworksCollected = event.playerCount;
          }
          setCollectedTotal(event.collectedTotal);
          setGoal(event.goal);
          const normX = Math.min(0.9, Math.max(0.1, event.x / 1200));
          engineRef.current?.launchColoredBurst(normX, 0.25 + Math.random() * 0.14, event.tint, 0.85);
          soundCbRef.current?.(0.65);
        }
        return;
      }

      if (event.type === "orb:spawned") {
        if (!orbsRef.current.has(event.orb.id)) {
          orbsRef.current.set(event.orb.id, event.orb);
        }
        return;
      }

      if (event.type === "countdown:started") {
        serverOffsetRef.current = event.serverTime - Date.now();
        setPhase("countdown");
        phaseRef.current = "countdown";
        setCountdownEndsAt(event.countdownEndsAt);
        setFinale(null);
        return;
      }

      if (event.type === "party:finale") {
        serverOffsetRef.current = event.serverTime - Date.now();
        setPhase("finale");
        phaseRef.current = "finale";
        setCountdownEndsAt(null);
        setRemainingSec(0);
        setFinale(event.finale);
        startTenMinuteCelebration(MIDNIGHT_CELEBRATION_DURATION_MS);
        return;
      }

      if (event.type === "party:reset") {
        serverOffsetRef.current = event.room.serverTime - Date.now();
        setPhase("gathering");
        phaseRef.current = "gathering";
        setCountdownEndsAt(null);
        setRemainingSec(null);
        setFinale(null);
        setCollectedTotal(event.room.collectedTotal);
        const nextOrbs = new Map<string, FireworkOrb>();
        for (const orb of event.room.orbs) nextOrbs.set(orb.id, orb);
        orbsRef.current = nextOrbs;
        for (const p of event.room.players) {
          const existing = playersRef.current.get(p.id);
          if (existing) existing.fireworksCollected = p.fireworksCollected;
        }
        return;
      }

      if (event.type === "error") {
        setError(event.message);
        setConnecting(false);
      }
    },
    [engineRef, spawnFlyingSkyWish, startTenMinuteCelebration, syncPlayerCount]
  );

  const connectWebSocket = useCallback(
    (profile: PartyJoinProfile & { initialFireworks?: number }) => {
      if (unmountedRef.current) return;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }

      setConnecting(true);
      setError("");

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${protocol}//${window.location.host}/ws/party`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmountedRef.current) return;
        ws.send(
          JSON.stringify({
            type: "join",
            roomId: profile.roomId,
            name: profile.name,
            color: profile.color,
            accessory: profile.accessory,
            initialFireworks: profile.initialFireworks,
          } satisfies PartyClientEvent)
        );
      };

      ws.onmessage = (msgEvent) => {
        try {
          const parsed = JSON.parse(String(msgEvent.data)) as PartyServerEvent;
          handleServerEvent(parsed);
        } catch {
          // Ignore malformed payloads.
        }
      };

      ws.onerror = () => {
        setError("Không thể kết nối phòng chơi thời gian thực. Đang thử lại…");
        setConnecting(false);
      };

      ws.onclose = () => {
        if (unmountedRef.current) return;
        if (profileRef.current) {
          reconnectTimerRef.current = window.setTimeout(() => {
            if (!unmountedRef.current && profileRef.current) {
              connectWebSocket(profileRef.current);
            }
          }, 2000);
        }
      };
    },
    [handleServerEvent]
  );

  const handleJoin = (profile: PartyJoinProfile) => {
    profileRef.current = profile;
    connectWebSocket(profile);
  };

  // Auto-join directly when transferred from Đại lộ kẹt xe
  useEffect(() => {
    if (!autoJoinProfile || autoJoinSentRef.current) return;
    autoJoinSentRef.current = true;
    profileRef.current = autoJoinProfile;
    connectWebSocket(autoJoinProfile);
  }, [autoJoinProfile, connectWebSocket]);

  // Cleanup socket, timers & celebration fireworks on unmount
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      onJoinedChange?.(false);
      engineRef.current?.stopMidnightCelebration();
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (brewTimerRef.current !== null) {
        window.clearTimeout(brewTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [engineRef, onJoinedChange]);

  // Sync plaza joined state with parent backdrop positioning
  useEffect(() => {
    onJoinedChange?.(joined);
  }, [joined, onJoinedChange]);

  // Seed a few serene ambient sky lanterns over Hồ Gươm when entering the plaza
  useEffect(() => {
    if (!joined) return;
    const now = performance.now();
    const w = window.innerWidth;
    const h = window.innerHeight;
    skyLanternsRef.current = [
      {
        id: lanternSeqRef.current++,
        screenX: w * 0.24,
        screenY: h * 0.36,
        vy: 14,
        drift: 4,
        scale: 0.72,
        swayPhase: 0.4,
        wish: "An khang",
        bornAt: now - 3000,
      },
      {
        id: lanternSeqRef.current++,
        screenX: w * 0.68,
        screenY: h * 0.28,
        vy: 16,
        drift: -3,
        scale: 0.66,
        swayPhase: 2.1,
        wish: "2027",
        bornAt: now - 2500,
      },
      {
        id: lanternSeqRef.current++,
        screenX: w * 0.48,
        screenY: h * 0.44,
        vy: 18,
        drift: 2,
        scale: 0.78,
        swayPhase: 4.3,
        wish: "Bình an",
        bornAt: now - 1500,
      },
    ];
  }, [joined]);

  // Buff countdown HUD ticker (MISA caffeine boost + handheld sparkler)
  useEffect(() => {
    if (!joined) return;
    const timer = window.setInterval(() => {
      const now = performance.now();
      const cRem = Math.max(0, Math.ceil((coffeeUntilRef.current - now) / 1000));
      const sRem = Math.max(0, Math.ceil((sparklerUntilRef.current - now) / 1000));
      setCoffeeBuffSec(cRem);
      if (cRem === 0) setCoffeeDrinkLabel(null);
      setSparklerSec(sRem);
    }, 300);
    return () => window.clearInterval(timer);
  }, [joined]);

  // Countdown tick display synced to server clock + real Vietnam 00:00 final 10s & 10-min celebration
  useEffect(() => {
    if (phase !== "countdown" || countdownEndsAt === null) {
      if (phase === "gathering") setRemainingSec(null);
      return;
    }
    const update = () => {
      const serverNow = Date.now() + serverOffsetRef.current;
      const diffSec = Math.max(0, Math.ceil((countdownEndsAt - serverNow) / 1000));
      setRemainingSec(diffSec);
    };
    update();
    const timer = window.setInterval(update, 120);
    return () => window.clearInterval(timer);
  }, [phase, countdownEndsAt]);

  useEffect(() => {
    if (!joined) return;
    const syncMidnightClock = () => {
      const serverNow = Date.now() + serverOffsetRef.current;
      const msToMidnight = NEW_YEAR_2027_UTC_MS - serverNow;

      if (msToMidnight > 0 && msToMidnight <= 10_000) {
        setRealCountdownSec(Math.ceil(msToMidnight / 1000));
      } else {
        setRealCountdownSec(null);
      }

      const midnightRemMs = getMidnightCelebrationRemainingMs(serverNow);
      if (midnightRemMs > 0 && !realMidnightTriggeredRef.current) {
        realMidnightTriggeredRef.current = true;
        startTenMinuteCelebration(midnightRemMs);
      }

      const nowPerf = performance.now();
      const celRemSec = Math.max(0, Math.ceil((celebrationEndsAtRef.current - nowPerf) / 1000));
      setCelebrationRemainingSec(celRemSec);
    };

    syncMidnightClock();
    const timer = window.setInterval(syncMidnightClock, 150);
    return () => window.clearInterval(timer);
  }, [joined, startTenMinuteCelebration]);

  // Keyboard movement, dance & Esc close panel
  useEffect(() => {
    if (!joined) return;
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActivePanel(null);
        return;
      }
      if (isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key)) {
        e.preventDefault();
        keysRef.current.add(key);
        targetPosRef.current = null;
      } else if (e.code === "Space") {
        e.preventDefault();
        const nextDance = !dancing;
        setDancing(nextDance);
        const self = selfIdRef.current ? playersRef.current.get(selfIdRef.current) : undefined;
        if (self) self.dancing = nextDance;
        sendEvent({ type: "dance", active: nextDance });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      keysRef.current.clear();
      joystickVecRef.current = { x: 0, y: 0 };
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      keysRef.current.clear();
      joystickVecRef.current = { x: 0, y: 0 };
    };
  }, [joined, dancing, sendEvent]);

  // Main 60fps Plaza Canvas Render & Local Movement Loop
  useEffect(() => {
    if (!joined) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const selfId = selfIdRef.current;
      const self = selfId ? playersRef.current.get(selfId) : undefined;
      const hasCoffeeBoost = now < coffeeUntilRef.current;
      const moveSpeed = hasCoffeeBoost ? PLAYER_SPEED * CAFFEINE_SPEED_MULTIPLIER : PLAYER_SPEED;

      // Update local player movement from virtual joystick, keyboard, or click-target
      if (self) {
        self.coffeeUntil = coffeeUntilRef.current;
        self.sparklerUntil = sparklerUntilRef.current;

        let vx = joystickVecRef.current.x;
        let vy = joystickVecRef.current.y;
        const keys = keysRef.current;
        if (keys.has("arrowleft") || keys.has("a")) vx -= 1;
        if (keys.has("arrowright") || keys.has("d")) vx += 1;
        if (keys.has("arrowup") || keys.has("w")) vy -= 1;
        if (keys.has("arrowdown") || keys.has("s")) vy += 1;

        let moved = false;
        const mag = Math.hypot(vx, vy);
        if (mag > 0.08) {
          targetPosRef.current = null;
          const normDiv = Math.max(1, mag);
          const next = clampPlazaPosition(
            self.x + (vx / normDiv) * moveSpeed * dt,
            self.y + (vy / normDiv) * moveSpeed * dt
          );
          if (Math.abs(next.x - self.x) > 0.2) self.facing = next.x > self.x ? "right" : "left";
          self.x = next.x;
          self.y = next.y;
          self.renderX = next.x;
          self.renderY = next.y;
          moved = true;
        } else if (targetPosRef.current) {
          const dx = targetPosRef.current.x - self.x;
          const dy = targetPosRef.current.y - self.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 6) {
            targetPosRef.current = null;
          } else {
            const step = Math.min(dist, moveSpeed * dt);
            const next = clampPlazaPosition(
              self.x + (dx / dist) * step,
              self.y + (dy / dist) * step
            );
            if (Math.abs(dx) > 1) self.facing = dx > 0 ? "right" : "left";
            self.x = next.x;
            self.y = next.y;
            self.renderX = next.x;
            self.renderY = next.y;
            moved = true;
          }
        }
        self.moving = moved;
        const nextNearby = findNearbyStation(self.x, self.y);
        stationAnimRef.current.nearbyStation = nextNearby;
        if (nextNearby !== lastNearbyStationRef.current) {
          lastNearbyStationRef.current = nextNearby;
          setNearbyStation(nextNearby);
        }

        if (moved && now - lastMoveEmitRef.current > 65) {
          lastMoveEmitRef.current = now;
          sendEvent({ type: "move", x: self.x, y: self.y, facing: self.facing });
        }
      }

      // Smoothly interpolate remote players
      for (const p of playersRef.current.values()) {
        if (p.id === selfId) continue;
        const dx = p.x - p.renderX;
        const dy = p.y - p.renderY;
        const dist = Math.hypot(dx, dy);
        p.moving = dist > 2;
        const factor = Math.min(1, dt * 11);
        p.renderX += dx * factor;
        p.renderY += dy * factor;
      }

      // Update floating sky lanterns rising into the Hanoi night sky
      for (const lantern of skyLanternsRef.current) {
        lantern.screenY -= lantern.vy * dt;
        lantern.screenX += lantern.drift * dt;
      }
      skyLanternsRef.current = skyLanternsRef.current.filter((l) => l.screenY > -55);

      // Update & continuously spawn glowing New Year wishes during the 10-minute celebration
      const isCelebrating = celebrationEndsAtRef.current > now;
      if (isCelebrating) {
        if (now >= nextWishSpawnAtRef.current) {
          spawnFlyingSkyWish();
          nextWishSpawnAtRef.current = now + 1250 + Math.random() * 550;
        }
        if (now >= nextCelebrationLanternAtRef.current) {
          const layoutNow = computePlazaLayout(width, height);
          const wish = LANTERN_WISHES[wishIdxRef.current % LANTERN_WISHES.length];
          wishIdxRef.current += 1;
          skyLanternsRef.current.push({
            id: lanternSeqRef.current++,
            screenX: width * (0.14 + Math.random() * 0.72),
            screenY: layoutNow.offsetY - 6,
            vy: 26 + Math.random() * 12,
            drift: (Math.random() - 0.5) * 10,
            scale: 0.8 + Math.random() * 0.28,
            swayPhase: Math.random() * Math.PI * 2,
            wish,
            bornAt: now,
          });
          if (skyLanternsRef.current.length > 28) skyLanternsRef.current.shift();
          nextCelebrationLanternAtRef.current = now + 3800 + Math.random() * 1600;
        }
      }

      for (const wish of skyWishesRef.current) {
        wish.screenY -= wish.vy * dt;
        wish.screenX += wish.drift * dt;
      }
      skyWishesRef.current = skyWishesRef.current.filter((w) => w.screenY > -90);

      // Update drifting peach blossom petals
      for (const pt of petalsRef.current) {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx += Math.sin(now * 0.004 + pt.rot) * 14 * dt;
        pt.rot += pt.vrot * dt;
      }
      petalsRef.current = petalsRef.current.filter((pt) => now - pt.bornAt < pt.lifeMs);

      ctx.clearRect(0, 0, width, height);
      const layout = computePlazaLayout(width, height);

      // Sky lanterns & glowing New Year wishes float gracefully over Hồ Gươm above the parapet
      drawSkyLanterns(ctx, skyLanternsRef.current, now);
      drawFlyingSkyWishes(ctx, skyWishesRef.current, now);

      // Stone promenade & string lights
      drawPlazaBackdrop(ctx, width, height, layout, now, phaseRef.current === "finale" || isCelebrating);

      // Drum shockwaves on the stone deck
      shockwavesRef.current = shockwavesRef.current.filter(
        (w) => now - w.startedAt < w.durationMs
      );
      drawPlazaShockwaves(ctx, shockwavesRef.current, layout, now);

      // Draw click target marker
      if (targetPosRef.current) {
        const tx = layout.offsetX + targetPosRef.current.x * layout.scaleX;
        const ty = layout.offsetY + targetPosRef.current.y * layout.scaleY;
        ctx.strokeStyle = "rgba(255, 218, 154, 0.5)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(tx, ty + 4, 12, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw glowing collectible orbs
      for (const orb of orbsRef.current.values()) {
        drawFireworkOrb(ctx, orb, layout, now);
      }

      // Depth-sort plaza stations and avatars together by Y coordinate
      type Drawable =
        | { kind: "station"; y: number; station: (typeof PLAZA_STATIONS)[number] }
        | { kind: "player"; y: number; player: RenderPlayer };

      const drawables: Drawable[] = [];
      for (const station of PLAZA_STATIONS) {
        drawables.push({ kind: "station", y: station.y, station });
      }
      for (const player of playersRef.current.values()) {
        drawables.push({ kind: "player", y: player.renderY, player });
      }
      drawables.sort((a, b) => a.y - b.y);

      for (const item of drawables) {
        if (item.kind === "station") {
          drawPlazaStation(ctx, item.station, layout, now, stationAnimRef.current);
        } else {
          drawAvatar(ctx, item.player, item.player.id === selfId, layout, now);
        }
      }

      // Drifting peach petals
      drawPlazaPetals(ctx, petalsRef.current, layout, now);

      // Pickup pop animations
      pickupsRef.current = pickupsRef.current.filter((e) => now - e.startedAt < 550);
      for (const eff of pickupsRef.current) {
        drawPickupEffect(ctx, eff, layout, now);
      }

      // Floating station activity popups
      popupsRef.current = popupsRef.current.filter((p) => now - p.startedAt < p.durationMs);
      drawFloatingPopups(ctx, popupsRef.current, layout, now);

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [joined, sendEvent, spawnFlyingSkyWish]);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const layout = computePlazaLayout(rect.width, rect.height);
    if (e.clientY - rect.top < layout.offsetY) {
      stationAnimRef.current.hoveredStation = null;
      return;
    }
    const world = screenToWorld(e.clientX, e.clientY, rect, layout);
    stationAnimRef.current.hoveredStation = hitTestPlazaStation(world.x, world.y);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const layout = computePlazaLayout(rect.width, rect.height);
    if (e.clientY - rect.top < layout.offsetY) {
      // Tapping the sky above the plaza still fires fireworks!
      const normX = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const normY = Math.min(0.6, Math.max(0.08, (e.clientY - rect.top) / rect.height));
      engineRef.current?.launchAt(normX, normY, 1.05);
      soundCbRef.current?.(0.8);
      return;
    }
    const world = screenToWorld(e.clientX, e.clientY, rect, layout);
    const hitStation = hitTestPlazaStation(world.x, world.y);
    if (hitStation) {
      triggerStationAction(hitStation);
      return;
    }
    setActivePanel(null);
    targetPosRef.current = clampPlazaPosition(world.x, world.y);
  };

  const handleToggleDance = useCallback(() => {
    setDancing((prev) => {
      const next = !prev;
      const self = selfIdRef.current ? playersRef.current.get(selfIdRef.current) : undefined;
      if (self) self.dancing = next;
      sendEvent({ type: "dance", active: next });
      return next;
    });
  }, [sendEvent]);

  const handleQuickSkyFirework = useCallback(() => {
    const normX = 0.2 + Math.random() * 0.6;
    const normY = 0.14 + Math.random() * 0.24;
    engineRef.current?.launchAt(normX, normY, 1.15);
    soundCbRef.current?.(0.85);
  }, [engineRef]);

  const setPadDir = useCallback((dx: number, dy: number) => {
    joystickVecRef.current = { x: dx, y: dy };
    if (dx !== 0 || dy !== 0) {
      targetPosRef.current = null;
    }
  }, []);

  const handleSendChat = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    sendEvent({ type: "chat", text: trimmed.slice(0, MAX_CHAT_LENGTH) });
    setChatInput("");
  };

  const handleCopyInvite = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("party", "1");
    url.searchParams.set("room", roomId);
    try {
      await navigator.clipboard.writeText(url.href);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2400);
    } catch {
      setInviteCopied(false);
    }
  };

  if (!joined) {
    return (
      <div className="relative z-10 grid min-h-[100dvh] w-full place-items-center overflow-y-auto px-3 py-4 sm:px-4 sm:py-8">
        <PartyJoinCard
          initialRoomId={initialRoomId}
          initialName={initialName}
          connecting={connecting}
          error={error}
          onJoin={handleJoin}
          onBack={onExit}
        />
      </div>
    );
  }

  const progressPct = Math.min(100, Math.round((collectedTotal / Math.max(1, goal)) * 100));
  const showTouchControls = isMobileLayout || showDesktopPad;
  const nearbyStationMeta = nearbyStation
    ? PLAZA_STATIONS.find((s) => s.id === nearbyStation) ?? null
    : null;

  return (
    <div
      data-testid="countdown-party-view"
      data-party-phase={phase}
      onContextMenu={(e) => {
        if (
          !(
            e.target instanceof HTMLInputElement ||
            e.target instanceof HTMLTextAreaElement
          )
        ) {
          e.preventDefault();
        }
      }}
      className="game-surface relative z-10 flex h-[100dvh] w-full flex-col justify-between overflow-hidden"
    >
      {/* Interactive full-viewport plaza canvas */}
      <canvas
        ref={canvasRef}
        data-testid="party-plaza-canvas"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onContextMenu={(e) => e.preventDefault()}
        className="game-control absolute inset-0 z-0 h-full w-full cursor-pointer touch-none"
      />

      {/* Top HUD (ultra-slim single row on landscape phones) */}
      <header
        className={`relative z-20 flex items-center justify-between gap-1.5 border-b border-gold/25 bg-[#190d19]/82 pl-[max(10px,env(safe-area-inset-left))] pr-[max(10px,env(safe-area-inset-right))] sm:gap-2 sm:px-6 ${
          isLandscapePhone ? "py-1" : "flex-wrap py-2 sm:py-2.5"
        }`}
      >
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onExit}
            className={`inline-flex items-center gap-1 rounded-full border border-gold/35 bg-[#2a1728] font-medium text-gold hover:bg-[#3a2037] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
              isLandscapePhone ? "min-h-[30px] px-2.5 text-[11px]" : "min-h-[36px] px-3 text-xs sm:min-h-[40px]"
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thoát</span>
          </button>

          <div className="flex items-center gap-1.5 text-xs text-ivory/90 sm:text-sm">
            <Users className="h-3.5 w-3.5 text-gold sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="font-semibold tabular-nums">
              {playerCount}
              {!isLandscapePhone ? " người" : ""}
            </span>
            {!isLandscapePhone && (
              <>
                <span className="hidden text-gold/45 sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden text-xs text-muted sm:inline">Phòng: {roomId}</span>
              </>
            )}
          </div>
        </div>

        {/* Active fun buff pills + shared fireworks goal */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {coffeeBuffSec > 0 && !isLandscapePhone && (
            <span className="hidden items-center gap-1 rounded-full border border-[#67e8f9]/45 bg-[#122636]/90 px-2.5 py-1 text-[11px] font-semibold text-[#8bf0ff] md:inline-flex">
              <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                {coffeeDrinkLabel ?? "MISA"} · {coffeeBuffSec}s
              </span>
            </span>
          )}
          {sparklerSec > 0 && !isLandscapePhone && (
            <span className="hidden items-center gap-1 rounded-full border border-[#ff9cc2]/45 bg-[#33162b]/90 px-2.5 py-1 text-[11px] font-semibold text-[#ffb8d6] md:inline-flex">
              <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">Pháo bông · {sparklerSec}s</span>
            </span>
          )}

          <div className="flex items-center gap-1.5 text-xs text-ivory sm:gap-2">
            <Sparkles className="h-3.5 w-3.5 text-gold sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="font-semibold tabular-nums">
              {collectedTotal}/{goal}
            </span>
            <div className="hidden h-2 w-20 overflow-hidden rounded-full bg-[#351e34] sm:block sm:w-24">
              <div
                className="h-full bg-gradient-to-r from-[#f4b965] to-[#ff81ad] transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={phase === "finale" || phase === "countdown"}
            onClick={() => sendEvent({ type: "start_countdown", durationMs: QUICK_COUNTDOWN_MS })}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] font-semibold text-[#2d1720] disabled:opacity-55 cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
              isLandscapePhone ? "min-h-[30px] px-2.5 text-[11px]" : "min-h-[36px] px-3 text-xs sm:min-h-[40px] sm:gap-1.5 sm:px-3.5"
            }`}
          >
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {phase === "countdown" && remainingSec !== null
                ? `Còn ${remainingSec}s`
                : phase === "finale"
                  ? "Đại tiệc!"
                  : isLandscapePhone
                    ? "Đếm 10s"
                    : "Đếm ngược 10s"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyInvite}
            aria-label="Mời bạn bè"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-gold/40 bg-[#2a1728] font-medium text-gold hover:bg-[#3a2037] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
              isLandscapePhone ? "min-h-[30px] px-2.5 text-[11px]" : "min-h-[36px] px-3 text-xs sm:min-h-[40px]"
            }`}
          >
            {inviteCopied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {!isLandscapePhone && <span className="hidden sm:inline">Đã sao chép</span>}
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                {!isLandscapePhone && <span className="hidden sm:inline">Mời bạn</span>}
              </>
            )}
          </button>
        </div>
      </header>

      {/* Slim Quick Plaza Activities Strip right below Top HUD on Mobile */}
      {isMobileLayout && (
        <div className="no-scrollbar relative z-20 flex items-center justify-start gap-1.5 overflow-x-auto border-b border-gold/18 bg-[#160b16]/70 py-1 pl-[max(10px,env(safe-area-inset-left))] pr-[max(10px,env(safe-area-inset-right))] backdrop-blur-sm sm:justify-center">
          <button
            type="button"
            onClick={() => triggerStationAction("misa_cafe")}
            className={`game-control inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold cursor-pointer ${
              activePanel === "misa" || coffeeBuffSec > 0
                ? "border-[#67e8f9] bg-[#163144] text-[#9ff4ff]"
                : "border-gold/30 bg-[#271526]/90 text-ivory"
            }`}
          >
            <Coffee className="h-3.5 w-3.5 text-[#67e8f9]" aria-hidden="true" />
            <span>{misaBrewingDrink ? "Đang pha…" : coffeeBuffSec > 0 ? `MISA (${coffeeBuffSec}s)` : "Cà phê MISA"}</span>
          </button>
          <button
            type="button"
            onClick={() => triggerStationAction("festival_drum")}
            className="game-control inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-full border border-gold/30 bg-[#271526]/90 px-2.5 text-[11px] font-semibold text-ivory cursor-pointer"
          >
            <Drum className="h-3.5 w-3.5 text-[#ffd166]" aria-hidden="true" />
            <span>Trống hội</span>
          </button>
          <button
            type="button"
            onClick={() => triggerStationAction("sky_lantern")}
            className="game-control inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-full border border-gold/30 bg-[#271526]/90 px-2.5 text-[11px] font-semibold text-ivory cursor-pointer"
          >
            <Flame className="h-3.5 w-3.5 text-[#ffae54]" aria-hidden="true" />
            <span>Đèn trời{lanternCount > 0 ? ` (${lanternCount})` : ""}</span>
          </button>
          <button
            type="button"
            onClick={() => triggerStationAction("sparkler_box")}
            className={`game-control inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold cursor-pointer ${
              sparklerSec > 0
                ? "border-[#ff9cc2] bg-[#3b1830] text-[#ffc4dd]"
                : "border-gold/30 bg-[#271526]/90 text-ivory"
            }`}
          >
            <Wand2 className="h-3.5 w-3.5 text-[#ff9cc2]" aria-hidden="true" />
            <span>{sparklerSec > 0 ? `Pháo bông (${sparklerSec}s)` : "Pháo bông"}</span>
          </button>
          <button
            type="button"
            onClick={() => triggerStationAction("fortune_tree")}
            className={`game-control inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold cursor-pointer ${
              activePanel === "fortune"
                ? "border-[#ff8ab3] bg-[#3b182c] text-[#ffd1e1]"
                : "border-gold/30 bg-[#271526]/90 text-ivory"
            }`}
          >
            <Flower2 className="h-3.5 w-3.5 text-[#ff8ab3]" aria-hidden="true" />
            <span>Xin quẻ</span>
          </button>
        </div>
      )}

      {/* Center sky countdown or 10-minute grand celebration banner */}
      <div
        className={`pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-start px-3 text-center ${
          isLandscapePhone ? "gap-1.5 pt-1.5" : "gap-2.5 px-4 pt-3 sm:pt-8"
        }`}
      >
        {isPortraitPhone && !rotateTipDismissed && celebrationRemainingSec === 0 && (
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-gold/45 bg-[#241224]/92 px-3 py-1 text-[11px] text-ivory shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
            <Smartphone className="h-3.5 w-3.5 shrink-0 rotate-90 text-gold" aria-hidden="true" />
            <span>Xoay ngang để ngắm pháo hoa &amp; quảng trường rộng hơn</span>
            <button
              type="button"
              onClick={() => {
                void requestLandscapeMode();
                setRotateTipDismissed(true);
              }}
              className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-[#2d1720] cursor-pointer"
            >
              Xoay
            </button>
            <button
              type="button"
              aria-label="Đóng gợi ý xoay ngang"
              onClick={() => setRotateTipDismissed(true)}
              className="grid h-5 w-5 place-items-center rounded-full text-muted hover:text-ivory cursor-pointer"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        )}

        {((phase === "countdown" && remainingSec !== null && remainingSec > 0) ||
          (realCountdownSec !== null && realCountdownSec > 0)) && (
          <div
            className={`animate-wish-appear rounded-3xl border border-gold/65 bg-[#1b0e1b]/86 shadow-[0_20px_70px_rgba(8,4,10,0.75)] backdrop-blur-sm ${
              isLandscapePhone ? "px-6 py-2" : "px-9 py-5"
            }`}
          >
            <p className="m-0 text-[10px] font-semibold tracking-[0.2em] text-gold sm:text-xs">
              {realCountdownSec !== null ? "10 GIÂY CUỐI ĐẾN 00:00 · 2027" : "CÙNG ĐẾM NGƯỢC"}
            </p>
            <p
              className={`year-display m-0 font-display font-bold leading-none tabular-nums ${
                isLandscapePhone ? "text-6xl" : "text-8xl sm:text-9xl"
              }`}
            >
              {realCountdownSec ?? remainingSec}
            </p>
            {!isLandscapePhone && (
              <p className="mt-1.5 mb-0 text-[11px] font-medium text-ivory/85">
                Chuẩn bị đón pháo hoa rực rỡ &amp; lời chúc năm mới bay lên trời!
              </p>
            )}
          </div>
        )}

        {celebrationRemainingSec > 0 && (
          <div
            className={`pointer-events-auto animate-wish-appear inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-gold/60 bg-[#1e0f1e]/86 shadow-[0_12px_40px_rgba(8,4,10,0.68)] backdrop-blur-sm ${
              isLandscapePhone ? "px-3 py-1" : "gap-2 px-4 py-1.5"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-gold sm:h-4 sm:w-4" aria-hidden="true" />
            <span className="text-[11px] font-bold tracking-wide text-gold sm:text-sm">
              CHÚC MỪNG NĂM MỚI 2027
            </span>
            <span className="text-gold/45" aria-hidden="true">
              ·
            </span>
            <span className="text-[11px] font-medium text-ivory/90 tabular-nums sm:text-xs">
              {isLandscapePhone ? "" : "Pháo hoa & lời chúc bay trời · "}
              {formatMmSs(celebrationRemainingSec)}
            </span>
            <button
              type="button"
              onClick={stopTenMinuteCelebration}
              className="ml-0.5 inline-flex min-h-[24px] items-center rounded-full border border-gold/35 bg-[#311a30] px-2.5 text-[10.5px] font-medium text-gold/90 hover:bg-[#422340] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
            >
              Dừng
            </button>
          </div>
        )}

        {phase === "finale" && finale && !isLandscapePhone && (
          <div className="animate-wish-appear max-w-[540px] rounded-3xl border border-gold/55 bg-[#1e0f1e]/84 px-7 py-4 shadow-[0_18px_70px_rgba(8,4,10,0.72)]">
            <p className="m-0 text-xs font-semibold tracking-[0.18em] text-gold">
              ĐẠI TIỆC PHÁO HOA 2027
            </p>
            <h2 className="year-display mt-1 mb-1.5 font-display text-3xl font-bold sm:text-4xl">
              Chúc mừng năm mới!
            </h2>
            <p className="m-0 text-sm text-ivory/90">
              Cả phòng đã gom được <strong className="text-gold">{finale.totalFireworks}</strong> pháo hoa cho đêm giao thừa. Gửi chat để lời chúc bay lên trời!
            </p>
            {finale.topCollectors.length > 0 && (
              <p className="mt-2 mb-0 text-xs text-muted">
                Dẫn đầu:{" "}
                {finale.topCollectors.map((c, i) => (
                  <span key={`${c.name}-${i}`}>
                    {i > 0 ? " · " : ""}
                    <strong className="text-gold">{c.name}</strong> ({c.count})
                  </span>
                ))}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Ergonomic Virtual Touch Controller Overlay for Plaza (Mobile Landscape & Portrait + Optional Desktop Toggle) */}
      {showTouchControls && (
        <>
          {/* Left Thumb: Pointer-captured 360° analog virtual walk stick */}
          <div
            className={`pointer-events-auto fixed left-[max(14px,env(safe-area-inset-left))] z-20 ${
              isMobileLayout
                ? "bottom-[max(12px,env(safe-area-inset-bottom))]"
                : "bottom-[126px]"
            }`}
          >
            <TouchDrivePad compact={isLandscapePhone} onDirectionChange={setPadDir} />
          </div>

          {/* Right Thumb: Contextual station interact button + Fireworks + Chat + Dance */}
          <div
            className={`pointer-events-auto fixed right-[max(14px,env(safe-area-inset-right))] z-20 flex flex-col items-end gap-2 ${
              isMobileLayout
                ? "bottom-[max(12px,env(safe-area-inset-bottom))]"
                : "bottom-[126px]"
            }`}
          >
            {nearbyStationMeta && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerStationAction(nearbyStationMeta.id);
                }}
                onContextMenu={(e) => e.preventDefault()}
                className="game-control animate-wish-appear inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#ffe3ab] bg-[#2a1428]/92 px-3 text-xs font-bold text-[#ffe9ad] shadow-[0_8px_24px_rgba(255,212,138,0.35)] backdrop-blur-sm active:scale-95 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                <span>{nearbyStationMeta.label}</span>
              </button>
            )}

            <div className="flex items-end gap-2">
              {isMobileLayout && (
                <button
                  type="button"
                  aria-expanded={chatDrawerOpen}
                  aria-label="Mở khung trò chuyện"
                  onClick={() => {
                    setChatDrawerOpen((v) => !v);
                    setActivePanel(null);
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  className={`game-control relative grid place-items-center rounded-full border border-gold/45 bg-[#231123]/86 text-gold shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-sm active:scale-95 cursor-pointer ${
                    isLandscapePhone ? "h-11 w-11" : "h-12 w-12"
                  }`}
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  {messages.length > 0 && (
                    <span className="absolute -top-1 -right-1 grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-[#2d1720] tabular-nums">
                      {messages.length > 99 ? "99" : messages.length}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                aria-label="Bắn pháo hoa lên trời"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleQuickSkyFirework();
                }}
                onContextMenu={(e) => e.preventDefault()}
                className={`game-control flex flex-col items-center justify-center rounded-full border border-[#ffb2d6]/70 bg-[#32152c]/90 text-[#ffd5ea] shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-sm active:scale-92 cursor-pointer ${
                  isLandscapePhone ? "h-12 w-12" : "h-[52px] w-[52px]"
                }`}
              >
                <Sparkles className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                <span className="mt-0.5 text-[9px] font-bold leading-none">PHÁO</span>
              </button>

              <button
                type="button"
                aria-pressed={dancing}
                aria-label={dancing ? "Dừng nhảy múa" : "Nhảy múa đón giao thừa"}
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleToggleDance();
                }}
                onContextMenu={(e) => e.preventDefault()}
                className={`game-control flex flex-col items-center justify-center rounded-full border-2 font-extrabold shadow-[0_10px_28px_rgba(255,184,96,0.38)] active:scale-92 cursor-pointer ${
                  isLandscapePhone ? "h-[58px] w-[58px]" : "h-[64px] w-[64px]"
                } ${
                  dancing
                    ? "border-[#fff2cc] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] text-[#2d1720]"
                    : "border-gold/65 bg-[#2a1529]/90 text-gold backdrop-blur-sm"
                }`}
              >
                <Music className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] leading-none tracking-wide">
                  {dancing ? "DỪNG" : "NHẢY"}
                </span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* MISA Coffee Robot Menu Popover */}
      {activePanel === "misa" && (
        <section
          aria-label="Quầy robot pha cà phê MISA"
          className={`fixed left-[max(12px,env(safe-area-inset-left))] z-30 w-[min(340px,calc(100%-24px))] animate-wish-appear overflow-y-auto rounded-2xl border border-[#67e8f9]/45 bg-[#1b0f1e]/95 p-3.5 shadow-[0_18px_55px_rgba(6,3,10,0.82)] backdrop-blur-md sm:left-6 sm:p-4 ${
            isLandscapePhone
              ? "top-[84px] max-h-[calc(100dvh-96px)]"
              : isMobileLayout
                ? "bottom-[154px] max-h-[calc(100dvh-250px)]"
                : "bottom-[124px] max-h-[calc(100dvh-210px)]"
          }`}
        >
          <div className="mb-2.5 flex items-start justify-between gap-2 border-b border-gold/20 pb-2">
            <div>
              <div className="flex items-center gap-1.5">
                <Coffee className="h-4 w-4 text-[#67e8f9]" aria-hidden="true" />
                <h3 className="m-0 text-sm font-bold text-ivory">Robot Pha Cà Phê MISA</h3>
              </div>
              <p className="mt-0.5 mb-0 text-[11px] text-muted">
                Phục vụ miễn phí đêm giao thừa · Uống vào chạy nhanh hơn!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel(null)}
              aria-label="Đóng quầy MISA"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted hover:text-ivory cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid gap-1.5 sm:gap-2">
            {MISA_DRINKS.map((drink) => {
              const brewingThis = misaBrewingDrink === drink.name;
              return (
                <button
                  key={drink.id}
                  type="button"
                  disabled={Boolean(misaBrewingDrink)}
                  onClick={() => orderMisaDrink(drink)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-gold/25 bg-[#291628]/90 px-3 py-2 text-left transition-colors hover:border-[#67e8f9]/65 hover:bg-[#341d34] disabled:opacity-65 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="m-0 text-xs font-semibold text-ivory">{drink.name}</p>
                    <p className="mt-0.5 mb-0 text-[11px] text-muted">{drink.desc}</p>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold text-[#24131c]"
                    style={{ backgroundColor: brewingThis ? "#67e8f9" : drink.accent }}
                  >
                    {brewingThis ? "Đang pha…" : "Gọi món"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Peach Blossom Fortune Slip Card */}
      {activePanel === "fortune" && currentFortune && (
        <section
          aria-label="Quẻ xuân 2027"
          className={`fixed right-[max(12px,env(safe-area-inset-right))] z-30 w-[min(340px,calc(100%-24px))] animate-wish-appear overflow-y-auto rounded-2xl border border-[#ff9cc2]/50 bg-[#22101f]/96 p-3.5 shadow-[0_18px_55px_rgba(6,3,10,0.82)] backdrop-blur-md sm:right-6 sm:p-4 ${
            isLandscapePhone
              ? "top-[84px] max-h-[calc(100dvh-96px)]"
              : isMobileLayout
                ? "bottom-[154px] max-h-[calc(100dvh-250px)]"
                : "bottom-[124px] max-h-[calc(100dvh-210px)]"
          }`}
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p className="m-0 text-[10px] font-bold tracking-[0.16em] text-[#ff9cc2]">
                {currentFortune.code} · {currentFortune.tag.toUpperCase()}
              </p>
              <h3 className="mt-0.5 mb-0 font-display text-xl font-bold text-gold">
                {currentFortune.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel(null)}
              aria-label="Đóng quẻ xuân"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted hover:text-ivory cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-1 mb-3 text-xs leading-relaxed text-ivory/90">
            {currentFortune.blessing}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={drawFortune}
              className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-full border border-gold/40 bg-[#321b30] px-3 text-xs font-semibold text-gold hover:bg-[#41233f] cursor-pointer"
            >
              <Flower2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Gieo quẻ khác</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sendEvent({ type: "chat", text: currentFortune.chatShare.slice(0, MAX_CHAT_LENGTH) });
                setActivePanel(null);
              }}
              className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-3 text-xs font-semibold text-[#2d1720] cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Khoe cả phòng</span>
            </button>
          </div>
        </section>
      )}

      {/* Collapsible chat history drawer (includes chat input & quick phrases on mobile!) */}
      {chatDrawerOpen && (
        <aside
          aria-label="Lịch sử trò chuyện phòng"
          className={`fixed right-[max(12px,env(safe-area-inset-right))] z-30 flex w-[min(320px,calc(100%-24px))] flex-col rounded-2xl border border-gold/35 bg-[#1e101d]/96 p-3 shadow-[0_16px_50px_rgba(8,4,10,0.82)] backdrop-blur-md sm:right-6 ${
            isLandscapePhone
              ? "top-[84px] max-h-[calc(100dvh-96px)]"
              : isMobileLayout
                ? "bottom-[154px] max-h-[270px]"
                : "bottom-[124px] max-h-[250px]"
          }`}
        >
          <div className="mb-2 flex items-center justify-between border-b border-gold/20 pb-1.5">
            <span className="text-xs font-semibold text-gold">Trò chuyện ({messages.length})</span>
            <button
              type="button"
              onClick={() => setChatDrawerOpen(false)}
              aria-label="Đóng khung trò chuyện"
              className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:text-ivory cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {isMobileLayout && (
            <div className="mb-1.5 flex flex-wrap gap-1">
              {QUICK_PHRASES.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => sendEvent({ type: "chat", text: phrase })}
                  className="rounded-full border border-gold/25 bg-[#2a1728] px-2 py-0.5 text-[10px] text-ivory/90 hover:border-gold/55 cursor-pointer"
                >
                  {phrase}
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {messages.length === 0 ? (
              <p className="m-0 py-2 text-center text-muted">Chưa có tin nhắn. Hãy chào mọi người!</p>
            ) : (
              messages.map((m) => (
                <p key={m.id} className="m-0 leading-snug text-ivory/90">
                  <strong className="text-gold">{m.name}:</strong> {m.text}
                </p>
              ))
            )}
          </div>
          {isMobileLayout && (
            <form onSubmit={handleSendChat} className="mt-2 flex items-center gap-1.5 border-t border-gold/20 pt-2">
              <label htmlFor="party-mobile-chat-input" className="sr-only">
                Nhắn tin cho mọi người trong phòng
              </label>
              <input
                id="party-mobile-chat-input"
                type="text"
                maxLength={MAX_CHAT_LENGTH}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn lời chúc bay lên trời…"
                className="min-h-[34px] min-w-0 flex-1 rounded-full border border-gold/30 bg-[#120a13] px-3 text-xs text-ivory placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-gold"
              />
              <button
                type="submit"
                aria-label="Gửi tin nhắn"
                className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-gold/45 bg-gold text-[#2d1720] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          )}
        </aside>
      )}

      {/* Desktop Bottom Activities Bar + Chat Dock (hidden on mobile so joystick & plaza stay wide open!) */}
      {!isMobileLayout && (
        <div className="relative z-20 flex flex-col">
          {/* Compact Plaza Activities Bar */}
          <div className="no-scrollbar flex items-center justify-start gap-1.5 overflow-x-auto border-t border-gold/18 bg-[#160b16]/76 px-3 py-1.5 backdrop-blur-sm sm:justify-center sm:gap-2 sm:px-6">
            <button
              type="button"
              onClick={() => triggerStationAction("misa_cafe")}
              className={`game-control inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                activePanel === "misa" || coffeeBuffSec > 0
                  ? "border-[#67e8f9] bg-[#163144] text-[#9ff4ff]"
                  : "border-gold/30 bg-[#271526]/90 text-ivory hover:border-[#67e8f9]/65"
              }`}
            >
              <Coffee className="h-3.5 w-3.5 text-[#67e8f9]" aria-hidden="true" />
              <span>{misaBrewingDrink ? "MISA đang pha…" : "Cà phê MISA"}</span>
            </button>

            <button
              type="button"
              onClick={() => triggerStationAction("festival_drum")}
              className="game-control inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border border-gold/30 bg-[#271526]/90 px-3 text-[11.5px] font-semibold text-ivory transition-colors hover:border-gold/70 hover:bg-[#361d34] cursor-pointer"
            >
              <Drum className="h-3.5 w-3.5 text-[#ffd166]" aria-hidden="true" />
              <span>Gõ trống hội</span>
            </button>

            <button
              type="button"
              onClick={() => triggerStationAction("sky_lantern")}
              className="game-control inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border border-gold/30 bg-[#271526]/90 px-3 text-[11.5px] font-semibold text-ivory transition-colors hover:border-[#ffae54]/80 hover:bg-[#361d34] cursor-pointer"
            >
              <Flame className="h-3.5 w-3.5 text-[#ffae54]" aria-hidden="true" />
              <span>
                Thả đèn trời{lanternCount > 0 ? ` (${lanternCount})` : ""}
              </span>
            </button>

            <button
              type="button"
              onClick={() => triggerStationAction("sparkler_box")}
              className={`game-control inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                sparklerSec > 0
                  ? "border-[#ff9cc2] bg-[#3b1830] text-[#ffc4dd]"
                  : "border-gold/30 bg-[#271526]/90 text-ivory hover:border-[#ff9cc2]/70"
              }`}
            >
              <Wand2 className="h-3.5 w-3.5 text-[#ff9cc2]" aria-hidden="true" />
              <span>{sparklerSec > 0 ? `Pháo bông (${sparklerSec}s)` : "Pháo bông"}</span>
            </button>

            <button
              type="button"
              onClick={() => triggerStationAction("fortune_tree")}
              className={`game-control inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                activePanel === "fortune"
                  ? "border-[#ff8ab3] bg-[#3b182c] text-[#ffd1e1]"
                  : "border-gold/30 bg-[#271526]/90 text-ivory hover:border-[#ff8ab3]/70"
              }`}
            >
              <Flower2 className="h-3.5 w-3.5 text-[#ff8ab3]" aria-hidden="true" />
              <span>Xin quẻ 2027</span>
            </button>
          </div>

          {/* Bottom control dock */}
          <footer className="flex flex-col gap-2 border-t border-gold/25 bg-[#190d19]/90 px-3 py-2 pb-[max(8px,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-2.5">
            <form onSubmit={handleSendChat} className="flex min-w-0 flex-1 items-center gap-2">
              <label htmlFor="party-chat-input" className="sr-only">
                Nhắn tin cho mọi người trong phòng
              </label>
              <input
                id="party-chat-input"
                type="text"
                maxLength={MAX_CHAT_LENGTH}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Trò chuyện cùng mọi người…"
                className="min-h-[40px] min-w-0 flex-1 rounded-full border border-gold/30 bg-[#120a13] px-4 text-sm text-ivory placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-gold sm:min-h-[42px]"
              />
              <button
                type="submit"
                aria-label="Gửi tin nhắn"
                className="grid h-[40px] w-[40px] shrink-0 place-items-center rounded-full border border-gold/45 bg-gold text-[#2d1720] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory sm:h-[42px] sm:w-[42px]"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              <div className="hidden items-center gap-1.5 xl:flex">
                {QUICK_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => sendEvent({ type: "chat", text: phrase })}
                    className="min-h-[34px] whitespace-nowrap rounded-full border border-gold/25 bg-[#2a1728] px-3 text-[11px] font-medium text-ivory/90 hover:border-gold/50 cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
                  >
                    {phrase}
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-pressed={showDesktopPad}
                onClick={() => setShowDesktopPad((v) => !v)}
                title={showDesktopPad ? "Ẩn nút điều khiển trên màn hình" : "Hiện nút điều khiển trên màn hình"}
                className={`game-control inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory sm:min-h-[42px] ${
                  showDesktopPad
                    ? "border-gold bg-[#3a2037] text-gold"
                    : "border-gold/35 bg-[#2a1728] text-ivory/90 hover:bg-[#3a2037]"
                }`}
              >
                <Gamepad2 className="h-4 w-4 text-gold" aria-hidden="true" />
                <span className="hidden lg:inline">Nút lái</span>
              </button>

              <button
                type="button"
                aria-pressed={dancing}
                onClick={handleToggleDance}
                className={`game-control inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory sm:min-h-[42px] sm:px-4 ${
                  dancing
                    ? "border-gold bg-gold text-[#2d1720]"
                    : "border-gold/40 bg-[#2a1728] text-gold hover:bg-[#3a2037]"
                }`}
              >
                <Music className="h-4 w-4" aria-hidden="true" />
                <span>{dancing ? "Đang nhảy" : "Nhảy múa"}</span>
              </button>

              <button
                type="button"
                aria-expanded={chatDrawerOpen}
                onClick={() => {
                  setChatDrawerOpen((v) => !v);
                  setActivePanel(null);
                }}
                className="game-control inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border border-gold/35 bg-[#2a1728] px-3 text-xs font-medium text-ivory/90 hover:bg-[#3a2037] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory sm:min-h-[42px] sm:px-3.5"
              >
                <MessageCircle className="h-4 w-4 text-gold" aria-hidden="true" />
                <span className="tabular-nums">{messages.length}</span>
              </button>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
}
