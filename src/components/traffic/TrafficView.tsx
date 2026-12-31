import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BellRing,
  Check,
  Copy,
  Gauge,
  KeyRound,
  MessageCircle,
  Send,
  Share2,
  Smartphone,
  Sparkles,
  Timer,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { DEFAULT_ROOM_ID, MAX_CHAT_LENGTH, PLAZA_ACCESS_PASSWORD } from "../../shared/partyTypes";
import type { PartyChatMessage } from "../../shared/partyTypes";
import {
  clampTrafficPosition,
  EMOJI_COOLDOWN_MS,
  getTrafficSpeedMultiplier,
  getVehicleMeta,
  HERO_ARREST_DURATION_MS,
  HERO_CARDS,
  HERO_TRANSFORM_DURATION_MS,
  heroIdFromLuckyKind,
  HORN_COOLDOWN_MS,
  INTERSECTIONS,
  QUICK_TRAFFIC_EMOJIS,
  rectsOverlap,
  remainingMeters,
  ROAD_LENGTH,
  TRAFFIC_FINISH_X,
  TRAFFIC_FUNNY_QUOTES,
  TRAFFIC_LEVEL_LABELS,
  TRAFFIC_TITLES,
} from "../../shared/trafficTypes";
import type {
  HeroId,
  LuckyItem,
  NpcVehicle,
  ObstacleKind,
  RoadObstacle,
  TitleId,
  TrafficClientEvent,
  TrafficEventState,
  TrafficLevel,
  TrafficServerEvent,
  VehicleId,
} from "../../shared/trafficTypes";
import { formatMmSs, getCountdownParts, getCountdownPhase, padTwo } from "../../utils/countdown";
import type { FireworksEngine } from "../../utils/fireworksEngine";
import type { PlayerSession } from "../../utils/playerSession";
import { useMobileGameLayout } from "../../utils/useMobileGameLayout";
import { TouchDrivePad } from "./TouchDrivePad";
import { TrafficCertificateDialog } from "./TrafficCertificateDialog";
import {
  computeTrafficCamera,
  drawTrafficWorld,
  type HornWave,
  type RenderTrafficPlayer,
  type TrafficPickupPop,
} from "./trafficDraw";
import { TrafficJoinCard, type TrafficJoinProfile } from "./TrafficJoinCard";
import {
  createInitialNpcs,
  createRoadObstacles,
  getPhotoNpcSpots,
  stepNpcs,
} from "./trafficSim";

interface TrafficViewProps {
  engineRef: React.MutableRefObject<FireworksEngine | null>;
  initialSession: PlayerSession;
  onSessionUpdate: (patch: Partial<PlayerSession>) => void;
  onTransferToPlaza: (payload: {
    name: string;
    color: PlayerSession["color"];
    accessory: PlayerSession["accessory"];
    roomId: string;
    initialFireworks: number;
  }) => void;
  onJoinedChange?: (joined: boolean) => void;
  onExit: () => void;
  onPlayHorn?: (freq: number, isCar: boolean) => void;
  onPlayPickup?: () => void;
  onPlayCheer?: () => void;
  onPlayBurstSound?: (scale: number) => void;
}

const HORN_LABELS: Record<VehicleId, string> = {
  car: "BÍP BÍP!",
  motorbike: "BÍP!",
  bicycle: "KÍNH COONG!",
  foot: "DẸP ĐƯỜNG NÀO!",
};

const QUICK_CHATS = [
  "Kẹt cứng rồi!",
  "Chúc mừng năm mới!",
  "Nhường đường với!",
  "Cố lên sắp tới rồi!",
];

const POLICE_CHECK_QUOTES = [
  "Công an hỏi thăm! Kiểm tra giấy tờ…",
  "CSGT vẫy lại thổi nồng độ cồn!",
  "Chú công an nhắc chạy chậm đêm 30!",
];

export function TrafficView({
  engineRef,
  initialSession,
  onSessionUpdate,
  onTransferToPlaza,
  onJoinedChange,
  onExit,
  onPlayHorn,
  onPlayPickup,
  onPlayCheer,
  onPlayBurstSound,
}: TrafficViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const profileRef = useRef<TrafficJoinProfile | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const unmountedRef = useRef(false);
  const resizeFnRef = useRef<(() => void) | null>(null);
  const modalPausedDrawRef = useRef(false);
  const { isLandscapePhone, isPortraitPhone, isMobileLayout, requestLandscapeMode } =
    useMobileGameLayout();
  const [rotateTipDismissed, setRotateTipDismissed] = useState(false);

  // Simulation refs for silky 60fps loop
  const playersRef = useRef<Map<string, RenderTrafficPlayer>>(new Map());
  const luckyRef = useRef<Map<string, LuckyItem>>(new Map());
  const npcsRef = useRef<NpcVehicle[]>(createInitialNpcs());
  const obstaclesRef = useRef<RoadObstacle[]>(createRoadObstacles());
  const slowDebuffRef = useRef<{
    until: number;
    factor: number;
    kind: ObstacleKind | null;
    label: string;
    cooldownByObstacle: Map<string, number>;
  }>({
    until: 0,
    factor: 1,
    kind: null,
    label: "",
    cooldownByObstacle: new Map(),
  });
  const hornWavesRef = useRef<HornWave[]>([]);
  const pickupPopsRef = useRef<TrafficPickupPop[]>([]);
  const selfIdRef = useRef<string | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const joystickVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastMoveEmitRef = useRef(0);
  const lastHornLocalRef = useRef(0);
  const lastEmojiLocalRef = useRef(0);
  const serverOffsetRef = useRef(0);
  const trafficLevelRef = useRef<TrafficLevel>("busy");
  const redLightRef = useRef(false);
  const activeEventRef = useRef<TrafficEventState | null>(null);
  const midnightPausedRef = useRef(false);
  const lowGraphicsRef = useRef(initialSession.lowGraphics);
  const fxEnabledRef = useRef(initialSession.fxEnabled);
  const soundEnabledRef = useRef(initialSession.soundEnabled);
  const countdownEndsAtRef = useRef<number>(Date.UTC(2026, 11, 31, 17, 0, 0));

  const soundCbRef = useRef({ onPlayHorn, onPlayPickup, onPlayCheer, onPlayBurstSound });
  soundCbRef.current = { onPlayHorn, onPlayPickup, onPlayCheer, onPlayBurstSound };

  // UI state
  const [joined, setJoined] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [roomId, setRoomId] = useState(initialSession.roomId || DEFAULT_ROOM_ID);
  const [playerCount, setPlayerCount] = useState(0);
  const [trafficLevel, setTrafficLevel] = useState<TrafficLevel>("busy");
  const [redLight, setRedLight] = useState(false);
  const [activeEvent, setActiveEvent] = useState<TrafficEventState | null>(null);
  const [distanceLeft, setDistanceLeft] = useState(TRAFFIC_FINISH_X - 150);
  const [luckyCount, setLuckyCount] = useState(0);
  const [hornsCount, setHornsCount] = useState(0);
  const [distanceTraveled, setDistanceTraveled] = useState(0);
  const [currentTitle, setCurrentTitle] = useState<TitleId>("tan_binh");
  const [arrivedModalOpen, setArrivedModalOpen] = useState(false);
  const [midnightModalOpen, setMidnightModalOpen] = useState(false);
  const [midnightReached, setMidnightReached] = useState(false);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<PartyChatMessage[]>([]);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [passwordCopied, setPasswordCopied] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(initialSession.soundEnabled);
  const [fxEnabled, setFxEnabled] = useState(initialSession.fxEnabled);
  const [lowGraphics, setLowGraphics] = useState(initialSession.lowGraphics);
  const [countdownDisplay, setCountdownDisplay] = useState("00:00:00");
  const [countdownPhase, setCountdownPhase] = useState<ReturnType<typeof getCountdownPhase>>("normal");
  const [countdownSecLeft, setCountdownSecLeft] = useState(999);
  const [isSelfArrived, setIsSelfArrived] = useState(false);
  const [activeVehicle, setActiveVehicle] = useState<VehicleId>(initialSession.vehicle);
  const [obstacleAlert, setObstacleAlert] = useState<string>("");
  const [activeHeroHud, setActiveHeroHud] = useState<{ id: HeroId; secLeft: number } | null>(null);
  const [arrestHudSec, setArrestHudSec] = useState(0);
  const heroChatTimerRef = useRef<number | null>(null);

  lowGraphicsRef.current = lowGraphics;
  fxEnabledRef.current = fxEnabled;
  soundEnabledRef.current = soundEnabled;
  modalPausedDrawRef.current = certificateOpen;

  useEffect(() => {
    onJoinedChange?.(joined);
  }, [joined, onJoinedChange]);

  useEffect(() => {
    resizeFnRef.current?.();
  }, [lowGraphics]);

  // Rotate funny road quotes
  useEffect(() => {
    const t = window.setInterval(() => {
      setQuoteIdx((idx) => (idx + 1) % TRAFFIC_FUNNY_QUOTES.length);
    }, 6500);
    return () => window.clearInterval(t);
  }, []);

  const sendEvent = useCallback((event: TrafficClientEvent) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    }
  }, []);

  const syncCount = useCallback(() => {
    setPlayerCount(playersRef.current.size);
  }, []);

  const triggerMidnightCelebration = useCallback(
    (selfTitle?: TitleId) => {
      setMidnightReached(true);
      midnightPausedRef.current = true;
      setMidnightModalOpen(true);
      if (selfTitle) {
        setCurrentTitle(selfTitle);
      } else {
        setCurrentTitle((prev) => (prev === "den_kip" ? "den_kip" : "xuyen_nam"));
      }
      if (fxEnabledRef.current) {
        engineRef.current?.triggerPartyFinale(2.2);
      }
      if (soundEnabledRef.current) {
        soundCbRef.current.onPlayBurstSound?.(1.3);
        soundCbRef.current.onPlayCheer?.();
      }
    },
    [engineRef]
  );

  const handleServerEvent = useCallback(
    (event: TrafficServerEvent) => {
      if (event.type === "init") {
        selfIdRef.current = event.selfId;
        serverOffsetRef.current = event.room.serverTime - Date.now();
        countdownEndsAtRef.current = event.room.countdownEndsAt;
        setRoomId(event.room.roomId);
        setTrafficLevel(event.room.level);
        trafficLevelRef.current = event.room.level;
        setRedLight(event.room.trafficLightRed);
        redLightRef.current = event.room.trafficLightRed;
        setActiveEvent(event.room.activeEvent);
        activeEventRef.current = event.room.activeEvent;
        setMessages(event.room.messages);

        const nextPlayers = new Map<string, RenderTrafficPlayer>();
        const nowPerf = performance.now();
        for (const p of event.room.players) {
          const heroRemain =
            p.heroId && p.heroUntil ? Math.max(0, p.heroUntil - event.room.serverTime) : 0;
          const arrestRemain =
            p.arrestedUntil ? Math.max(0, p.arrestedUntil - event.room.serverTime) : 0;
          nextPlayers.set(p.id, {
            ...p,
            renderX: p.x,
            renderY: p.y,
            moving: false,
            heroLocalUntil: heroRemain > 0 ? nowPerf + heroRemain : 0,
            arrestedLocalUntil: arrestRemain > 0 ? nowPerf + arrestRemain : 0,
          });
          if (p.id === event.selfId) {
            setDistanceLeft(remainingMeters(p.x));
            setLuckyCount(p.luckyCollected);
            setHornsCount(p.hornsCount);
            setCurrentTitle(p.titleId);
            setIsSelfArrived(p.arrived);
            setActiveVehicle(p.vehicle);
            if (arrestRemain > 0) {
              setArrestHudSec(Math.ceil(arrestRemain / 1000));
            } else if (p.heroId && heroRemain > 0) {
              setActiveHeroHud({ id: p.heroId, secLeft: Math.ceil(heroRemain / 1000) });
            }
          }
        }
        playersRef.current = nextPlayers;

        const nextLucky = new Map<string, LuckyItem>();
        for (const item of event.room.luckyItems) {
          nextLucky.set(item.id, item);
        }
        luckyRef.current = nextLucky;

        syncCount();
        setJoined(true);
        setConnecting(false);
        setError("");

        if (event.room.midnightReached) {
          triggerMidnightCelebration();
        }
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
          syncCount();
        }
        return;
      }

      if (event.type === "player:left") {
        if (playersRef.current.delete(event.playerId)) {
          syncCount();
        }
        return;
      }

      if (event.type === "player:moved") {
        if (event.playerId === selfIdRef.current) return;
        const player = playersRef.current.get(event.playerId);
        if (player) {
          player.x = event.x;
          player.y = event.y;
          player.speed = event.speed;
          player.facing = event.facing;
          player.arrived = event.arrived;
        }
        return;
      }

      if (event.type === "player:horn") {
        const nowPerf = performance.now();
        const player = playersRef.current.get(event.playerId);
        let hornLabel = HORN_LABELS[event.vehicle];
        if (player) {
          player.hornAt = nowPerf;
          player.hornsCount = event.count;
          if (player.heroId && player.heroLocalUntil && nowPerf < player.heroLocalUntil) {
            hornLabel = HERO_CARDS[player.heroId].hornShout;
          }
        }
        hornWavesRef.current.push({
          x: event.x,
          y: event.y,
          label: hornLabel,
          startedAt: nowPerf,
        });
        if (event.playerId === selfIdRef.current) {
          setHornsCount(event.count);
        }
        if (soundEnabledRef.current && event.playerId !== selfIdRef.current) {
          const meta = getVehicleMeta(event.vehicle);
          soundCbRef.current.onPlayHorn?.(meta.hornTone, event.vehicle === "car");
        }
        return;
      }

      if (event.type === "player:emoji") {
        const player = playersRef.current.get(event.playerId);
        if (player) {
          player.emojiText = event.emoji;
          player.emojiAt = performance.now();
        }
        return;
      }

      if (event.type === "player:arrested") {
        const nowPerf = performance.now();
        const serverNow = Date.now() + serverOffsetRef.current;
        const remainMs = Math.max(800, Math.min(HERO_ARREST_DURATION_MS + 500, event.arrestedUntil - serverNow));
        const p = playersRef.current.get(event.playerId);
        if (p) {
          p.heroId = null;
          p.heroUntil = 0;
          p.heroLocalUntil = 0;
          p.arrestedUntil = event.arrestedUntil;
          p.arrestedLocalUntil = nowPerf + remainMs;
          p.speed = 0;
          p.moving = false;
        }
        if (event.playerId === selfIdRef.current) {
          if (heroChatTimerRef.current !== null) {
            window.clearTimeout(heroChatTimerRef.current);
            heroChatTimerRef.current = null;
          }
          setActiveHeroHud(null);
          setArrestHudSec(Math.ceil(remainMs / 1000));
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
        return;
      }

      if (event.type === "lucky:collected") {
        const nowPerf = performance.now();
        if (luckyRef.current.delete(event.itemId)) {
          const pickedHeroId = event.heroId ?? heroIdFromLuckyKind(event.kind);
          const heroMeta = pickedHeroId ? HERO_CARDS[pickedHeroId] : null;
          const label =
            pickedHeroId === "tre_trau"
              ? "🔥 CHÁY PHỐ! TRẺ TRÂU XÌ PO (10s)!"
              : heroMeta
                ? `⚡ HÓA THÂN ${heroMeta.name.toUpperCase()} (10s)!`
                : event.kind === "lixi"
                  ? "+1 Lì xì!"
                  : event.kind === "clover"
                    ? "+1 May mắn!"
                    : "+1 Pháo hoa!";
          pickupPopsRef.current.push({
            x: event.x,
            y: event.y,
            label,
            startedAt: nowPerf,
          });

          const collector = playersRef.current.get(event.playerId);
          if (collector && pickedHeroId) {
            collector.heroId = pickedHeroId;
            collector.heroUntil = event.heroUntil ?? Date.now() + HERO_TRANSFORM_DURATION_MS;
            collector.heroLocalUntil = nowPerf + HERO_TRANSFORM_DURATION_MS;
            collector.arrestedLocalUntil = 0;
          }

          if (event.playerId === selfIdRef.current) {
            setLuckyCount(event.playerLucky);
            if (pickedHeroId && heroMeta) {
              // Instantly shake off any traffic slowdown debuff when transforming!
              slowDebuffRef.current.until = 0;
              slowDebuffRef.current.kind = null;
              slowDebuffRef.current.label = "";
              setObstacleAlert("");
              setActiveHeroHud({ id: pickedHeroId, secLeft: 10 });

              // Schedule a second witty battle-cry mid-gallop (~4.8s in)
              if (heroChatTimerRef.current !== null) {
                window.clearTimeout(heroChatTimerRef.current);
              }
              heroChatTimerRef.current = window.setTimeout(() => {
                if (unmountedRef.current) return;
                const me = selfIdRef.current ? playersRef.current.get(selfIdRef.current) : undefined;
                if (
                  me &&
                  me.heroId === pickedHeroId &&
                  me.heroLocalUntil &&
                  performance.now() < me.heroLocalUntil - 1000
                ) {
                  const followUp =
                    heroMeta.chats[(Math.floor(Math.random() * heroMeta.chats.length) + 1) % heroMeta.chats.length];
                  sendEvent({ type: "chat", text: followUp.slice(0, MAX_CHAT_LENGTH) });
                }
              }, 4800);

              if (soundEnabledRef.current) {
                soundCbRef.current.onPlayCheer?.();
                soundCbRef.current.onPlayBurstSound?.(0.85);
              }
            } else if (soundEnabledRef.current) {
              soundCbRef.current.onPlayPickup?.();
            }
          }
        }
        return;
      }

      if (event.type === "lucky:spawned") {
        luckyRef.current.set(event.item.id, event.item);
        return;
      }

      if (event.type === "event:changed") {
        setActiveEvent(event.event);
        activeEventRef.current = event.event;
        setTrafficLevel(event.level);
        trafficLevelRef.current = event.level;
        return;
      }

      if (event.type === "light:changed") {
        setRedLight(event.red);
        redLightRef.current = event.red;
        return;
      }

      if (event.type === "player:arrived") {
        const p = playersRef.current.get(event.playerId);
        if (p) {
          p.arrived = true;
          p.titleId = event.titleId;
        }
        if (event.playerId === selfIdRef.current) {
          setIsSelfArrived(true);
          setCurrentTitle("den_kip");
          setArrivedModalOpen(true);
          if (fxEnabledRef.current) {
            engineRef.current?.launchWishShow("warm");
          }
          if (soundEnabledRef.current) {
            soundCbRef.current.onPlayCheer?.();
          }
        }
        return;
      }

      if (event.type === "countdown:started") {
        serverOffsetRef.current = event.serverTime - Date.now();
        countdownEndsAtRef.current = event.countdownEndsAt;
        setMidnightReached(false);
        setMidnightModalOpen(false);
        midnightPausedRef.current = false;
        return;
      }

      if (event.type === "traffic:midnight") {
        serverOffsetRef.current = event.serverTime - Date.now();
        const myTitle = selfIdRef.current ? event.titles[selfIdRef.current] : undefined;
        triggerMidnightCelebration(myTitle);
        return;
      }

      if (event.type === "error") {
        setError(event.message);
        setConnecting(false);
      }
    },
    [engineRef, sendEvent, syncCount, triggerMidnightCelebration]
  );

  const connectWebSocket = useCallback(
    (profile: TrafficJoinProfile) => {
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
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/traffic`);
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
            vehicle: profile.vehicle,
          } satisfies TrafficClientEvent)
        );
      };

      ws.onmessage = (msgEvent) => {
        try {
          const parsed = JSON.parse(String(msgEvent.data)) as TrafficServerEvent;
          handleServerEvent(parsed);
        } catch {
          // Ignore malformed payloads.
        }
      };

      ws.onerror = () => {
        setError("Không thể kết nối Đại lộ kẹt xe. Đang thử lại…");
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

  const handleJoin = (profile: TrafficJoinProfile) => {
    profileRef.current = profile;
    onSessionUpdate({
      name: profile.name,
      color: profile.color,
      accessory: profile.accessory,
      roomId: profile.roomId,
      vehicle: profile.vehicle,
    });
    connectWebSocket(profile);
  };

  // Cleanup socket & timers on unmount
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (heroChatTimerRef.current !== null) {
        window.clearTimeout(heroChatTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  // Synchronized countdown clock tick
  useEffect(() => {
    const update = () => {
      const serverNow = Date.now() + serverOffsetRef.current;
      const target = countdownEndsAtRef.current;
      const parts = getCountdownParts(serverNow, target);
      const phase = getCountdownPhase(serverNow, target);
      const totalSec = Math.max(0, Math.ceil((target - serverNow) / 1000));
      setCountdownSecLeft(totalSec);
      setCountdownPhase(phase);
      if (parts.reached) {
        setCountdownDisplay("00:00");
      } else if (totalSec <= 3600) {
        setCountdownDisplay(formatMmSs(totalSec));
      } else {
        setCountdownDisplay(`${padTwo(parts.hours)}:${padTwo(parts.minutes)}:${padTwo(parts.seconds)}`);
      }
    };
    update();
    const timer = window.setInterval(update, 160);
    return () => window.clearInterval(timer);
  }, []);

  const handleHorn = useCallback(() => {
    const now = performance.now();
    if (now - lastHornLocalRef.current < HORN_COOLDOWN_MS) return;
    lastHornLocalRef.current = now;
    const meta = getVehicleMeta(activeVehicle);
    if (soundEnabledRef.current) {
      soundCbRef.current.onPlayHorn?.(meta.hornTone, activeVehicle === "car");
    }
    sendEvent({ type: "horn" });
  }, [activeVehicle, sendEvent]);

  const handleEmoji = useCallback(
    (emoji: string) => {
      const now = performance.now();
      if (now - lastEmojiLocalRef.current < EMOJI_COOLDOWN_MS) return;
      lastEmojiLocalRef.current = now;
      sendEvent({ type: "emoji", emoji });
    },
    [sendEvent]
  );

  // Keyboard movement + horn (H) + quick emoji (1-4)
  useEffect(() => {
    if (!joined) return;
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key)) {
        e.preventDefault();
        keysRef.current.add(key);
      } else if (key === "h" || e.code === "Space") {
        e.preventDefault();
        handleHorn();
      } else if (["1", "2", "3", "4"].includes(key)) {
        const idx = Number(key) - 1;
        handleEmoji(QUICK_TRAFFIC_EMOJIS[idx]);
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
    };
  }, [joined, handleHorn, handleEmoji]);

  // Main 60fps canvas simulation & rendering loop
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
      const dpr = lowGraphicsRef.current ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    resizeFnRef.current = resize;
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();
    let lastDrawTime = 0;
    let localDistAccum = 0;
    let lastHudUpdate = 0;
    let arrivedEmitted = false;

    const frame = (now: number) => {
      const minFrameGap = modalPausedDrawRef.current ? 120 : lowGraphicsRef.current ? 33 : 0;
      if (minFrameGap > 0 && now - lastDrawTime < minFrameGap) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      lastDrawTime = now;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const serverNow = Date.now() + serverOffsetRef.current;
      const cPhase = getCountdownPhase(serverNow, countdownEndsAtRef.current);

      stepNpcs(npcsRef.current, dt, {
        trafficLevel: trafficLevelRef.current,
        redLight: redLightRef.current,
        activeEvent: activeEventRef.current,
        paused: midnightPausedRef.current,
        obstacles: obstaclesRef.current,
      });

      const selfId = selfIdRef.current;
      const self = selfId ? playersRef.current.get(selfId) : undefined;

      if (self && !midnightPausedRef.current) {
        const selfArrested = Boolean(self.arrestedLocalUntil && now < self.arrestedLocalUntil);
        if (!selfArrested && self.arrestedLocalUntil) {
          self.arrestedLocalUntil = 0;
        }
        const selfHeroId: HeroId | null =
          !selfArrested && self.heroId && self.heroLocalUntil && now < self.heroLocalUntil
            ? self.heroId
            : null;
        if (!selfHeroId && self.heroId) {
          self.heroId = null;
          self.heroLocalUntil = 0;
        }
        const selfHeroActive = Boolean(selfHeroId);

        const debuff = slowDebuffRef.current;
        if (selfHeroActive || (debuff.until > 0 && now >= debuff.until)) {
          debuff.until = 0;
          debuff.factor = 1;
          debuff.kind = null;
          debuff.label = "";
        }
        self.slowedKind = !selfHeroActive && !selfArrested && debuff.until > now ? debuff.kind : null;

        let vx = selfArrested ? 0 : joystickVecRef.current.x;
        let vy = selfArrested ? 0 : joystickVecRef.current.y;
        const keys = keysRef.current;
        if (!selfArrested) {
          if (keys.has("arrowleft") || keys.has("a")) vx -= 1;
          if (keys.has("arrowright") || keys.has("d")) vx += 1;
          if (keys.has("arrowup") || keys.has("w")) vy -= 1;
          if (keys.has("arrowdown") || keys.has("s")) vy += 1;
        }

        let moved = false;
        let justArrested = false;
        if (!selfArrested && Math.hypot(vx, vy) > 0.08) {
          const mag = Math.hypot(vx, vy);
          const nx = vx / Math.max(1, mag);
          const ny = vy / Math.max(1, mag);
          const meta = getVehicleMeta(self.vehicle);
          const onSidewalkNow = self.y < 104 || self.y > 336;
          const pedBoost =
            activeEventRef.current?.kind === "pedestrian_lane" &&
            (self.vehicle === "foot" || self.vehicle === "bicycle");

          let maxSpd = selfHeroActive
            ? selfHeroId === "tre_trau"
              ? 335
              : 315
            : onSidewalkNow
              ? meta.sidewalkSpeed
              : meta.maxSpeed;
          if (!selfHeroActive) {
            if (!onSidewalkNow) {
              maxSpd *= getTrafficSpeedMultiplier(trafficLevelRef.current, self.vehicle);
            }
            if (pedBoost && onSidewalkNow) {
              maxSpd *= 1.38;
            }
            if (
              activeEventRef.current?.kind === "police_checkpoint" &&
              !onSidewalkNow &&
              self.vehicle !== "foot"
            ) {
              maxSpd *= 0.7;
            }

            // Active obstacle slow debuff (ổ gà, công an hỏi thăm, vũng nước, ...)
            if (debuff.until > now) {
              maxSpd *= debuff.factor;
            }

            // Slow politely at red light stop line when driving on asphalt
            if (redLightRef.current && !onSidewalkNow && nx > 0 && self.vehicle !== "foot") {
              for (const ix of INTERSECTIONS) {
                const distToStop = ix - 44 - (self.x + meta.width * 0.45);
                if (distToStop >= -8 && distToStop <= 28) {
                  maxSpd *= 0.25;
                  break;
                }
              }
            }
          }

          let candX = self.x + nx * maxSpd * dt;
          let candY = self.y + ny * maxSpd * dt;

          // Check collisions with road obstacles
          for (const obs of obstaclesRef.current) {
            if (Math.abs(obs.x - candX) > 110) continue;
            if (
              rectsOverlap(
                candX,
                candY,
                (selfHeroActive ? 36 : meta.width) * 0.85,
                (selfHeroActive ? 20 : meta.height) * 0.85,
                obs.x,
                obs.y,
                obs.width * 0.9,
                obs.height * 0.88
              )
            ) {
              const cdUntil = debuff.cooldownByObstacle.get(obs.id) ?? 0;

              if (selfHeroActive && selfHeroId) {
                if (obs.kind === "police_check") {
                  if (selfHeroId === "tre_trau") {
                    // KHẮC TINH DUY NHẤT: Đụng CSGT là bị xích cổ & thu giữ Xì Po ngay lập tức!
                    debuff.cooldownByObstacle.set(obs.id, now + 6500);
                    self.heroId = null;
                    self.heroUntil = 0;
                    self.heroLocalUntil = 0;
                    self.arrestedLocalUntil = now + HERO_ARREST_DURATION_MS;
                    self.speed = 0;
                    self.moving = false;
                    justArrested = true;
                    candX = self.x;
                    candY = self.y;
                    if (heroChatTimerRef.current !== null) {
                      window.clearTimeout(heroChatTimerRef.current);
                      heroChatTimerRef.current = null;
                    }
                    pickupPopsRef.current.push({
                      x: obs.x,
                      y: obs.y - 30,
                      label: "🚔 TOANG! CSGT XÍCH CỔ TRẺ TRÂU!",
                      startedAt: now,
                    });
                    sendEvent({ type: "hero:arrested" });
                    setActiveHeroHud(null);
                    setArrestHudSec(Math.ceil(HERO_ARREST_DURATION_MS / 1000));
                    if (soundEnabledRef.current) {
                      soundCbRef.current.onPlayHorn?.(720, false);
                      window.setTimeout(() => {
                        if (!unmountedRef.current && soundEnabledRef.current) {
                          soundCbRef.current.onPlayHorn?.(510, false);
                        }
                      }, 180);
                    }
                  } else if (now >= cdUntil) {
                    debuff.cooldownByObstacle.set(obs.id, now + 4500);
                    pickupPopsRef.current.push({
                      x: obs.x,
                      y: obs.y - 30,
                      label: `CSGT: Ơ kìa ${HERO_CARDS[selfHeroId].name}?! Mời tướng quân đi trước!`,
                      startedAt: now,
                    });
                  }
                } else if (obs.solid) {
                  // Warhorse / Xì Po smoothly vaults past stalled cars & barriers
                  const pushDir = candY <= obs.y ? -1 : 1;
                  candX = self.x + nx * maxSpd * dt * 0.84;
                  candY = self.y + pushDir * 30 * dt + ny * maxSpd * dt * 0.85;
                }
                break;
              }

              if (obs.solid) {
                // Solid obstacles (xe chết máy, rào chắn thi công) brake and nudge around
                const pushDir = candY <= obs.y ? -1 : 1;
                candX = self.x + nx * maxSpd * dt * obs.slowFactor;
                candY = self.y + pushDir * 42 * dt + ny * maxSpd * dt * 0.65;
                if (now >= cdUntil) {
                  debuff.cooldownByObstacle.set(obs.id, now + 2200);
                  const msg =
                    obs.kind === "broken_car"
                      ? "Xe chết máy chắn làn!"
                      : "Rào chắn đang thi công!";
                  debuff.until = Math.max(debuff.until, now + obs.slowDurationMs);
                  debuff.factor = Math.min(debuff.factor, obs.slowFactor + 0.12);
                  debuff.kind = obs.kind;
                  debuff.label = msg;
                  pickupPopsRef.current.push({
                    x: self.x,
                    y: self.y - 8,
                    label: msg,
                    startedAt: now,
                  });
                }
              } else if (obs.kind === "police_check") {
                if (now >= cdUntil) {
                  debuff.cooldownByObstacle.set(obs.id, now + 5200);
                  const isMotorized = self.vehicle === "motorbike" || self.vehicle === "car";
                  const msg = isMotorized
                    ? POLICE_CHECK_QUOTES[Math.floor(obs.x) % POLICE_CHECK_QUOTES.length]
                    : "Chú công an: Chúc năm mới đi bộ an toàn!";
                  debuff.until = now + (isMotorized ? obs.slowDurationMs : 950);
                  debuff.factor = isMotorized ? obs.slowFactor : 0.62;
                  debuff.kind = "police_check";
                  debuff.label = msg;
                  pickupPopsRef.current.push({
                    x: obs.x,
                    y: obs.y - 26,
                    label: msg,
                    startedAt: now,
                  });
                }
              } else if (obs.kind === "pothole") {
                if (now >= cdUntil) {
                  debuff.cooldownByObstacle.set(obs.id, now + 2600);
                  const msg =
                    self.vehicle === "foot"
                      ? "Bước hụt ổ gà! Đi cẩn thận!"
                      : "Sập ổ gà! Giảm tốc độ!";
                  debuff.until = now + obs.slowDurationMs;
                  debuff.factor = self.vehicle === "foot" ? 0.58 : obs.slowFactor;
                  debuff.kind = "pothole";
                  debuff.label = msg;
                  pickupPopsRef.current.push({
                    x: self.x,
                    y: self.y - 8,
                    label: msg,
                    startedAt: now,
                  });
                }
              } else if (obs.kind === "flood_puddle") {
                candX = self.x + nx * maxSpd * dt * obs.slowFactor;
                candY = self.y + ny * maxSpd * dt * 0.72;
                if (now >= cdUntil) {
                  debuff.cooldownByObstacle.set(obs.id, now + 2200);
                  const msg = "Đường ngập nước! Đi chậm lại!";
                  debuff.until = Math.max(debuff.until, now + obs.slowDurationMs);
                  debuff.factor = Math.min(debuff.factor, obs.slowFactor);
                  debuff.kind = "flood_puddle";
                  debuff.label = msg;
                  pickupPopsRef.current.push({
                    x: self.x,
                    y: self.y - 6,
                    label: msg,
                    startedAt: now,
                  });
                }
              }
              break;
            }
          }

          if (!justArrested) {
            // Gentle soft collision against NPCs (mounted warhorse / Xì Po slices cleanly through traffic!)
            for (const npc of npcsRef.current) {
              if (Math.abs(npc.x - candX) > 105) continue;
              if (
                rectsOverlap(
                  candX,
                  candY,
                  (selfHeroActive ? 34 : meta.width) * 0.85,
                  (selfHeroActive ? 18 : meta.height) * 0.85,
                  npc.x,
                  npc.y,
                  npc.width * 0.9,
                  npc.height * 0.9
                )
              ) {
                if (selfHeroActive) {
                  candX = self.x + nx * maxSpd * dt * 0.86;
                  candY = self.y + ny * maxSpd * dt * 0.92;
                } else if (self.vehicle === "foot" || self.vehicle === "bicycle") {
                  candX = self.x + nx * maxSpd * dt * 0.55;
                  candY = self.y + ny * maxSpd * dt * 0.8;
                } else {
                  const pushDir = candY <= npc.y ? -1 : 1;
                  candX = self.x + nx * maxSpd * dt * 0.26;
                  candY = self.y + pushDir * 36 * dt + ny * maxSpd * dt * 0.6;
                }
                break;
              }
            }

            const clamped = clampTrafficPosition(
              candX,
              candY,
              selfHeroActive ? "motorbike" : self.vehicle
            );
            const stepDist = Math.hypot(clamped.x - self.x, clamped.y - self.y);
            localDistAccum += stepDist;
            if (nx < -0.15) self.facing = "left";
            else if (nx > 0.15) self.facing = "right";
            self.x = clamped.x;
            self.y = clamped.y;
            self.renderX = clamped.x;
            self.renderY = clamped.y;
            self.speed = Math.round(stepDist / Math.max(0.016, dt));
            moved = stepDist > 0.2;
          }
        } else {
          self.speed = 0;
        }
        self.moving = moved;

        if (moved && now - lastMoveEmitRef.current > 75) {
          lastMoveEmitRef.current = now;
          sendEvent({
            type: "move",
            x: self.x,
            y: self.y,
            speed: self.speed,
            facing: self.facing,
          });
        }

        if (!self.arrived && !arrivedEmitted && self.x >= TRAFFIC_FINISH_X) {
          arrivedEmitted = true;
          sendEvent({ type: "arrive" });
        }

        if (now - lastHudUpdate > 160) {
          lastHudUpdate = now;
          setDistanceLeft(remainingMeters(self.x));
          setDistanceTraveled(Math.round(localDistAccum));
          const activeLabel =
            !selfHeroActive && !selfArrested && slowDebuffRef.current.until > now
              ? slowDebuffRef.current.label
              : "";
          setObstacleAlert((prev) => (prev === activeLabel ? prev : activeLabel));
          const nextArrestSec =
            self.arrestedLocalUntil && now < self.arrestedLocalUntil
              ? Math.max(1, Math.ceil((self.arrestedLocalUntil - now) / 1000))
              : 0;
          setArrestHudSec((prev) => (prev === nextArrestSec ? prev : nextArrestSec));
          if (selfHeroId && self.heroLocalUntil && !justArrested) {
            const secLeft = Math.max(0, Math.ceil((self.heroLocalUntil - now) / 1000));
            setActiveHeroHud((prev) =>
              prev && prev.id === selfHeroId && prev.secLeft === secLeft
                ? prev
                : { id: selfHeroId, secLeft }
            );
          } else {
            setActiveHeroHud((prev) => (prev === null ? prev : null));
          }
        }
      }

      // Smoothly interpolate remote players
      for (const p of playersRef.current.values()) {
        if (p.id === selfId) continue;
        const dx = p.x - p.renderX;
        const dy = p.y - p.renderY;
        const dist = Math.hypot(dx, dy);
        p.moving = dist > 2;
        const factor = Math.min(1, dt * 10);
        p.renderX += dx * factor;
        p.renderY += dy * factor;
      }

      hornWavesRef.current = hornWavesRef.current.filter((w) => now - w.startedAt < 700);
      pickupPopsRef.current = pickupPopsRef.current.filter((p) => now - p.startedAt < 1100);

      const focusX = self ? self.renderX : 200;
      const cam = computeTrafficCamera(width, height, focusX);

      drawTrafficWorld(ctx, cam, {
        nowMs: now,
        players: Array.from(playersRef.current.values()),
        selfId,
        npcs: npcsRef.current,
        obstacles: obstaclesRef.current,
        luckyItems: Array.from(luckyRef.current.values()),
        redLight: redLightRef.current,
        activeEvent: activeEventRef.current,
        hornWaves: hornWavesRef.current,
        pickupPops: pickupPopsRef.current,
        photoSpots: getPhotoNpcSpots(activeEventRef.current),
        lowGraphics: lowGraphicsRef.current,
        isFinalFiveMin: cPhase === "final_5m" || cPhase === "final_60s" || cPhase === "final_10s",
        isMidnight: cPhase === "midnight_reached" || midnightPausedRef.current,
      });

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      resizeFnRef.current = null;
    };
  }, [joined, sendEvent]);

  const handleSendChat = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    sendEvent({ type: "chat", text: trimmed.slice(0, MAX_CHAT_LENGTH) });
    setChatInput("");
  };

  const handleCopyPassword = async () => {
    try {
      await navigator.clipboard.writeText(PLAZA_ACCESS_PASSWORD);
      setPasswordCopied(true);
      window.setTimeout(() => setPasswordCopied(false), 2200);
    } catch {
      setPasswordCopied(false);
    }
  };

  const handleCopyInvite = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("traffic", "1");
    url.searchParams.set("room", roomId);
    try {
      await navigator.clipboard.writeText(url.href);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2200);
    } catch {
      setInviteCopied(false);
    }
  };

  const handleGoToPlaza = () => {
    const p = profileRef.current;
    onSessionUpdate({
      name: p?.name ?? initialSession.name,
      color: p?.color ?? initialSession.color,
      accessory: p?.accessory ?? initialSession.accessory,
      roomId,
      vehicle: activeVehicle,
      fireworksCarried: Math.min(20, luckyCount),
    });
    // Explicitly close traffic socket before transferring
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }
    onTransferToPlaza({
      name: p?.name ?? initialSession.name,
      color: p?.color ?? initialSession.color,
      accessory: p?.accessory ?? initialSession.accessory,
      roomId,
      initialFireworks: luckyCount,
    });
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    onSessionUpdate({ soundEnabled: next });
  };

  const toggleFx = () => {
    const next = !fxEnabled;
    setFxEnabled(next);
    onSessionUpdate({ fxEnabled: next });
  };

  const toggleLowGraphics = () => {
    const next = !lowGraphics;
    setLowGraphics(next);
    onSessionUpdate({ lowGraphics: next });
  };

  const setPadDir = useCallback((dx: number, dy: number) => {
    joystickVecRef.current = { x: dx, y: dy };
  }, []);

  if (!joined) {
    return (
      <div className="relative z-10 grid min-h-[100dvh] w-full place-items-center overflow-y-auto px-3 py-4 sm:px-4 sm:py-8">
        <TrafficJoinCard
          initialProfile={{
            name: initialSession.name,
            color: initialSession.color,
            accessory: initialSession.accessory,
            roomId: initialSession.roomId || DEFAULT_ROOM_ID,
            vehicle: initialSession.vehicle,
          }}
          connecting={connecting}
          error={error}
          onJoin={handleJoin}
          onBack={onExit}
        />
      </div>
    );
  }

  const progressPct = Math.min(
    100,
    Math.max(0, Math.round(((TRAFFIC_FINISH_X - distanceLeft) / TRAFFIC_FINISH_X) * 100))
  );
  const playerName = profileRef.current?.name || initialSession.name || "Khách xuân";

  return (
    <div
      data-testid="traffic-boulevard-view"
      data-traffic-level={trafficLevel}
      onContextMenu={(e) => {
        if (
          !(
            e.target instanceof HTMLInputElement ||
            e.target instanceof HTMLTextAreaElement ||
            e.target instanceof HTMLElement && e.target.tagName === "CODE"
          )
        ) {
          e.preventDefault();
        }
      }}
      className="game-surface relative z-10 flex h-[100dvh] w-full flex-col justify-between overflow-hidden"
    >
      {/* Full-viewport Hanoi Boulevard Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="traffic-canvas"
        onContextMenu={(e) => e.preventDefault()}
        className="game-control absolute inset-0 z-0 h-full w-full touch-none"
      />

      {/* Top HUD (ultra-compact single row on landscape phones) */}
      <header
        className={`relative z-20 border-b border-gold/25 bg-[#190d19]/88 pl-[max(10px,env(safe-area-inset-left))] pr-[max(10px,env(safe-area-inset-right))] ${
          isLandscapePhone ? "py-1" : "py-1.5 sm:px-5 sm:py-2"
        }`}
      >
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onExit}
              className={`inline-flex items-center gap-1 rounded-full border border-gold/35 bg-[#2a1728] font-medium text-gold hover:bg-[#3a2037] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
                isLandscapePhone ? "min-h-[30px] px-2.5 text-[11px]" : "min-h-[34px] px-2.5 text-xs sm:min-h-[36px] sm:px-3"
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Thoát</span>
            </button>

            <div className="flex items-center gap-1.5 text-xs text-ivory/90">
              <Users className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
              <span className="font-semibold tabular-nums">{playerCount}</span>
              {!isLandscapePhone && (
                <>
                  <span className="hidden text-gold/45 sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden rounded-full border border-gold/30 bg-[#2d182b] px-2 py-0.5 text-[11px] font-medium text-gold sm:inline">
                    {TRAFFIC_LEVEL_LABELS[trafficLevel]}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Inline Journey progress bar (shown on landscape phones AND md+ screens) */}
          <div
            className={`${
              isLandscapePhone ? "flex min-w-[120px] max-w-[260px]" : "hidden md:flex md:min-w-[200px] md:max-w-[320px]"
            } flex-1 items-center gap-1.5 sm:gap-2`}
          >
            <span className="shrink-0 text-[11px] font-semibold text-ivory tabular-nums">
              {distanceLeft}m
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#351e34] sm:h-2">
              <div
                className="h-full bg-gradient-to-r from-[#f4b965] to-[#ff81ad] transition-[width] duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="shrink-0 text-[11px] font-semibold text-gold tabular-nums">
              <Sparkles className="mr-0.5 inline h-3 w-3" aria-hidden="true" />
              {luckyCount}
            </span>
          </div>

          {/* Shared VN Countdown & Quick Controls */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full border border-gold/40 bg-[#2c172b] font-semibold text-gold tabular-nums ${
                isLandscapePhone ? "min-h-[30px] px-2 text-[11px]" : "min-h-[32px] px-2.5 text-xs sm:min-h-[34px]"
              }`}
              title="Đồng hồ chung theo giờ Việt Nam (UTC+7)"
            >
              <Timer className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>{countdownDisplay}</span>
            </span>

            {!isLandscapePhone && (
              <button
                type="button"
                onClick={() => sendEvent({ type: "start_countdown", durationMs: 10_000 })}
                className="hidden min-h-[34px] items-center gap-1 rounded-full border border-[#ffe3ab]/60 bg-[#3a1f32] px-2.5 text-[11px] font-medium text-[#ffe3ab] hover:bg-[#4b2941] sm:inline-flex cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
                title="Đồng bộ đếm ngược 10 giây thử nghiệm cho cả 2 chế độ"
              >
                <span>Đếm 10s</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCertificateOpen(true)}
              aria-label="Mở thẻ chứng nhận"
              title="Thẻ chứng nhận KẸTDOWN 2027"
              className={`grid place-items-center rounded-full border border-gold/35 bg-[#2a1728] text-gold hover:bg-[#3a2037] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
                isLandscapePhone ? "h-[30px] w-[30px]" : "h-[32px] w-[32px] sm:h-[34px] sm:w-[34px]"
              }`}
            >
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? "Tắt âm thanh" : "Bật âm thanh"}
              className={`grid place-items-center rounded-full border border-gold/35 bg-[#2a1728] text-gold hover:bg-[#3a2037] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
                isLandscapePhone ? "h-[30px] w-[30px]" : "h-[32px] w-[32px] sm:h-[34px] sm:w-[34px]"
              }`}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> : <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>

            {!isLandscapePhone && (
              <button
                type="button"
                onClick={toggleFx}
                aria-pressed={fxEnabled}
                aria-label={fxEnabled ? "Tắt hiệu ứng pháo hoa" : "Bật hiệu ứng pháo hoa"}
                title={fxEnabled ? "Hiệu ứng: Bật" : "Hiệu ứng: Tắt"}
                className={`grid h-[32px] w-[32px] place-items-center rounded-full border sm:h-[34px] sm:w-[34px] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
                  fxEnabled ? "border-gold/50 bg-[#3a2037] text-gold" : "border-gold/25 bg-[#1e101f] text-muted"
                }`}
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleLowGraphics}
              aria-pressed={lowGraphics}
              aria-label={lowGraphics ? "Tắt chế độ nhẹ" : "Bật chế độ nhẹ"}
              title={lowGraphics ? "Đồ họa: Nhẹ" : "Đồ họa: Cao"}
              className={`hidden h-[34px] w-[34px] place-items-center rounded-full border lg:grid cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
                lowGraphics ? "border-gold bg-gold text-[#2d1720]" : "border-gold/35 bg-[#2a1728] text-gold"
              }`}
            >
              <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleCopyInvite}
              aria-label="Mời bạn bè"
              className={`grid place-items-center rounded-full border border-gold/35 bg-[#2a1728] text-gold hover:bg-[#3a2037] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
                isLandscapePhone ? "h-[30px] w-[30px]" : "h-[32px] w-[32px] sm:h-[34px] sm:w-[34px]"
              }`}
            >
              {inviteCopied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Share2 className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Portrait mobile journey bar (hidden on landscape phone since it's already inline above!) */}
        {!isLandscapePhone && (
          <div className="mt-1 flex items-center gap-2 md:hidden">
            <span className="text-[11px] font-semibold text-ivory tabular-nums">
              Còn {distanceLeft}m
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#351e34]">
              <div
                className="h-full bg-gradient-to-r from-[#f4b965] to-[#ff81ad] transition-[width] duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="rounded-full border border-gold/25 bg-[#2d182b] px-1.5 py-0.5 text-[10px] font-medium text-gold">
              {TRAFFIC_LEVEL_LABELS[trafficLevel]}
            </span>
            <span className="text-[11px] text-gold tabular-nums">
              <Sparkles className="mr-0.5 inline h-3 w-3" aria-hidden="true" />
              {luckyCount}
            </span>
          </div>
        )}
      </header>

      {/* Center overlay: Landscape hint on portrait phone / active events / final 60s & 10s countdown */}
      <div
        className={`pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-start px-3 text-center ${
          isLandscapePhone ? "gap-1 pt-1.5" : "gap-1.5 pt-2.5 sm:gap-2 sm:pt-3"
        }`}
      >
        {/* Helpful landscape recommendation on portrait phone */}
        {isPortraitPhone && !rotateTipDismissed && !activeHeroHud && !midnightReached && (
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-gold/45 bg-[#241224]/92 px-3 py-1 text-[11px] text-ivory shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
            <Smartphone className="h-3.5 w-3.5 shrink-0 rotate-90 text-gold" aria-hidden="true" />
            <span>Xoay ngang điện thoại để lái xe rộng &amp; dễ hơn</span>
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

        {activeEvent ? (
          <div
            className={`rounded-2xl border border-gold/50 bg-[#231022]/88 shadow-[0_10px_32px_rgba(0,0,0,0.5)] ${
              isLandscapePhone ? "px-3 py-1" : "px-4 py-1.5"
            }`}
          >
            <p className="m-0 text-[11px] font-bold text-gold sm:text-xs">{activeEvent.title}</p>
            {!isLandscapePhone && (
              <p className="m-0 text-[11px] text-ivory/90">{activeEvent.subtitle}</p>
            )}
          </div>
        ) : !isLandscapePhone ? (
          <p className="m-0 rounded-full border border-gold/25 bg-[#1d0f1e]/82 px-3.5 py-1 text-[11px] font-medium text-gold/95 sm:text-xs">
            {TRAFFIC_FUNNY_QUOTES[quoteIdx]}
          </p>
        ) : null}

        {arrestHudSec > 0 && (
          <div
            className={`animate-wish-appear rounded-2xl border-2 border-red-400/80 bg-[#2a0c1c]/94 shadow-[0_12px_36px_rgba(239,68,68,0.45)] ${
              isLandscapePhone ? "px-3 py-1" : "px-4 py-1.5"
            }`}
          >
            <p className="m-0 text-[11px] font-extrabold tracking-wide text-red-200 sm:text-sm">
              🚔 BỊ CSGT XÍCH CỔ! · <span className="tabular-nums">{arrestHudSec}s</span>
            </p>
            {!isLandscapePhone && (
              <p className="m-0 text-[11px] text-rose-100/90">
                Đụng chốt công an là khắc tinh của Trẻ Trâu — thu giữ Xì Po &amp; phóng lợn!
              </p>
            )}
          </div>
        )}

        {activeHeroHud && arrestHudSec === 0 && (
          <div
            className={`animate-wish-appear rounded-2xl border shadow-[0_12px_36px_rgba(0,0,0,0.6)] ${
              isLandscapePhone ? "px-3 py-1" : "px-4 py-1.5"
            }`}
            style={{
              borderColor: HERO_CARDS[activeHeroHud.id].accentColor,
              backgroundColor: "rgba(34, 12, 24, 0.92)",
            }}
          >
            <p className="m-0 text-[11px] font-extrabold tracking-wide text-[#ffe9ad] sm:text-sm">
              {activeHeroHud.id === "tre_trau"
                ? "🔥 CHÁY PHỐ · TRẺ TRÂU XÌ PO"
                : `⚡ HÓA THÂN ${HERO_CARDS[activeHeroHud.id].name.toUpperCase()}`}{" "}
              · <span className="tabular-nums">{activeHeroHud.secLeft}s</span>
            </p>
            {!isLandscapePhone && (
              <p className="m-0 text-[11px] text-ivory/90">
                {activeHeroHud.id === "tre_trau"
                  ? "Cầm phóng lợn chạy Xì Po phụt khói cháy bánh — NÉ CHỐT CSGT kẻo bị xích!"
                  : `Cưỡi ${HERO_CARDS[activeHeroHud.id].mountName} cầm ${HERO_CARDS[activeHeroHud.id].weaponName} — Phi thẳng bất chấp kẹt xe & chốt CSGT!`}
              </p>
            )}
          </div>
        )}

        {obstacleAlert && !activeHeroHud && arrestHudSec === 0 && (
          <span className="rounded-full border border-amber-400/65 bg-amber-950/85 px-3 py-0.5 text-[11px] font-semibold text-amber-200 shadow-[0_8px_24px_rgba(0,0,0,0.45)] sm:px-3.5 sm:py-1 sm:text-xs">
            {obstacleAlert}
          </span>
        )}

        {redLight && !activeEvent && !obstacleAlert && !activeHeroHud && arrestHudSec === 0 && (
          <span className="rounded-full border border-rose-400/50 bg-rose-950/70 px-3 py-0.5 text-[10.5px] font-semibold text-rose-200 sm:text-[11px]">
            Đèn đỏ phía trước · Đi bộ &amp; xe đạp vẫn đi vỉa hè được!
          </span>
        )}

        {countdownSecLeft > 0 && countdownSecLeft <= 30 && !midnightReached && !isSelfArrived && (
          <button
            type="button"
            onClick={handleGoToPlaza}
            className="pointer-events-auto animate-wish-appear inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#ffe3ab] bg-gradient-to-r from-[#ffe5b4] to-[#f4b965] px-3.5 py-1 text-[11px] font-bold text-[#2d1720] shadow-[0_12px_36px_rgba(255,180,92,0.42)] transition-transform hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory sm:min-h-[38px] sm:px-4 sm:text-xs"
          >
            <Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Quảng trường đã mở khóa 30s cuối · Vào ngay!</span>
          </button>
        )}

        {countdownPhase === "final_60s" && !midnightReached && (
          <div
            className={`rounded-2xl border border-gold/55 bg-[#1f0e1f]/86 shadow-[0_14px_48px_rgba(0,0,0,0.6)] ${
              isLandscapePhone ? "px-3.5 py-1" : "mt-1 px-5 py-2"
            }`}
          >
            <p className="m-0 text-[9.5px] font-semibold tracking-[0.16em] text-gold">
              60 GIÂY CUỐI CÙNG
            </p>
            <p
              className={`year-display m-0 font-display font-bold leading-none tabular-nums ${
                isLandscapePhone ? "text-2xl" : "text-4xl"
              }`}
            >
              {countdownSecLeft}s
            </p>
          </div>
        )}

        {countdownPhase === "final_10s" && !midnightReached && (
          <div
            className={`animate-wish-appear rounded-3xl border border-gold/70 bg-[#1b0d1b]/88 shadow-[0_20px_70px_rgba(0,0,0,0.75)] ${
              isLandscapePhone ? "px-6 py-2" : "mt-2 px-9 py-4"
            }`}
          >
            <p className="m-0 text-[10px] font-semibold tracking-[0.2em] text-gold sm:text-xs">
              CÙNG ĐẾM NGƯỢC
            </p>
            <p
              className={`year-display m-0 font-display font-bold leading-none tabular-nums ${
                isLandscapePhone ? "text-6xl" : "text-7xl sm:text-8xl"
              }`}
            >
              {countdownSecLeft}
            </p>
          </div>
        )}
      </div>

      {/* Ergonomic Mobile Touch Controller Overlay (works seamlessly in Landscape AND Portrait!) */}
      {isMobileLayout && (
        <>
          {/* Left Thumb: Pointer-captured analog virtual steering pad */}
          <div className="pointer-events-auto fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-[max(14px,env(safe-area-inset-left))] z-20">
            <TouchDrivePad compact={isLandscapePhone} onDirectionChange={setPadDir} />
          </div>

          {/* Right Thumb: Floating emoji reactions, chat drawer toggle & big Horn button */}
          <div className="pointer-events-auto fixed right-[max(14px,env(safe-area-inset-right))] bottom-[max(12px,env(safe-area-inset-bottom))] z-20 flex flex-col items-end gap-2">
            {/* Compact quick emoji strip */}
            <div className="flex items-center gap-1 rounded-full border border-gold/30 bg-[#1b0d1d]/74 p-1 backdrop-blur-sm">
              {QUICK_TRAFFIC_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleEmoji(em);
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label={`Thả biểu cảm ${em}`}
                  className={`game-control grid place-items-center rounded-full bg-[#2a1529]/85 active:scale-90 active:bg-gold/30 cursor-pointer ${
                    isLandscapePhone ? "h-8 w-8 text-sm" : "h-9 w-9 text-base"
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>

            {/* Primary thumb action buttons: Chat + Big Horn */}
            <div className="flex items-end gap-2.5">
              <button
                type="button"
                aria-expanded={chatDrawerOpen}
                aria-label="Mở khung trò chuyện"
                onClick={() => setChatDrawerOpen((v) => !v)}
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

              <button
                type="button"
                aria-label="Bấm còi xe"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleHorn();
                }}
                onContextMenu={(e) => e.preventDefault()}
                className={`game-control flex flex-col items-center justify-center rounded-full border-2 border-[#fff0c9] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] font-extrabold text-[#2d1720] shadow-[0_10px_28px_rgba(255,184,96,0.42)] active:scale-92 cursor-pointer ${
                  isLandscapePhone ? "h-[58px] w-[58px]" : "h-[64px] w-[64px]"
                }`}
              >
                <BellRing className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="mt-0.5 text-[10px] leading-none tracking-wide">CÒI</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Collapsible chat history drawer (includes chat input on mobile so bottom stays open!) */}
      {chatDrawerOpen && (
        <aside
          aria-label="Lịch sử trò chuyện Đại lộ"
          className={`fixed right-[max(12px,env(safe-area-inset-right))] z-30 flex flex-col rounded-2xl border border-gold/40 bg-[#1e101d]/96 p-3 shadow-[0_16px_50px_rgba(8,4,10,0.85)] backdrop-blur-md ${
            isLandscapePhone
              ? "top-[48px] max-h-[calc(100dvh-64px)] w-[min(320px,calc(100%-24px))]"
              : isMobileLayout
                ? "bottom-[132px] max-h-[270px] w-[min(320px,calc(100%-24px))]"
                : "bottom-[76px] max-h-[250px] w-[min(310px,calc(100%-24px))] sm:right-5"
          }`}
        >
          <div className="mb-2 flex items-center justify-between border-b border-gold/20 pb-1.5">
            <span className="text-xs font-semibold text-gold">Trò chuyện ({messages.length})</span>
            <button
              type="button"
              onClick={() => setChatDrawerOpen(false)}
              aria-label="Đóng lịch sử trò chuyện"
              className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:text-ivory cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mb-2 flex flex-wrap gap-1">
            {QUICK_CHATS.map((phrase) => (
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
          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {messages.length === 0 ? (
              <p className="m-0 py-2 text-center text-muted">Chưa có tin nhắn. Hô vang cùng cả phố!</p>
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
              <label htmlFor="traffic-mobile-chat-input" className="sr-only">
                Gửi lời chúc hoặc trò chuyện trên đại lộ
              </label>
              <input
                id="traffic-mobile-chat-input"
                type="text"
                maxLength={MAX_CHAT_LENGTH}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn gì đó trên đại lộ…"
                className="min-h-[36px] min-w-0 flex-1 rounded-full border border-gold/30 bg-[#120a13] px-3 text-xs text-ivory placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-gold"
              />
              <button
                type="submit"
                aria-label="Gửi tin nhắn"
                className="grid h-[36px] w-[36px] shrink-0 place-items-center rounded-full border border-gold/45 bg-gold text-[#2d1720] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          )}
        </aside>
      )}

      {/* Desktop Bottom control dock (hidden on mobile so the boulevard stays wide open!) */}
      {!isMobileLayout && (
        <footer className="relative z-20 flex flex-col gap-2 border-t border-gold/25 bg-[#190d19]/92 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <form onSubmit={handleSendChat} className="flex min-w-0 flex-1 items-center gap-1.5">
            <label htmlFor="traffic-chat-input" className="sr-only">
              Gửi lời chúc hoặc trò chuyện trên đại lộ
            </label>
            <input
              id="traffic-chat-input"
              type="text"
              maxLength={MAX_CHAT_LENGTH}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Gửi lời chúc trên đại lộ…"
              className="min-h-[40px] min-w-0 flex-1 rounded-full border border-gold/30 bg-[#120a13] px-3.5 text-sm text-ivory placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-gold"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
              className="grid h-[40px] w-[40px] shrink-0 place-items-center rounded-full border border-gold/45 bg-gold text-[#2d1720] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="flex items-center justify-between gap-1 sm:justify-end sm:gap-1.5">
            <div className="flex items-center gap-0.5 sm:gap-1">
              {QUICK_TRAFFIC_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => handleEmoji(em)}
                  aria-label={`Thả biểu cảm ${em}`}
                  className="game-control grid h-9 w-[30px] place-items-center rounded-full border border-gold/25 bg-[#281526] text-sm hover:border-gold/55 hover:bg-[#381e36] sm:h-[38px] sm:w-[34px] sm:text-base cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleHorn}
              className="game-control inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-2.5 text-[11px] font-semibold text-[#2d1720] sm:min-h-[40px] sm:gap-1.5 sm:px-3.5 sm:text-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
            >
              <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Bấm còi</span>
            </button>

            <button
              type="button"
              aria-expanded={chatDrawerOpen}
              onClick={() => setChatDrawerOpen((v) => !v)}
              className="game-control inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-full border border-gold/35 bg-[#2a1728] px-2.5 text-[11px] font-medium text-ivory/90 hover:bg-[#3a2037] sm:min-h-[40px] sm:px-3 sm:text-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0 text-gold sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="tabular-nums">{messages.length}</span>
            </button>
          </div>
        </footer>
      )}

      {/* Arrival modal: Đến kịp giao thừa */}
      {arrivedModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Đến kịp giao thừa"
          className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-[#09040b]/78 p-3 sm:p-4"
        >
          <div className="my-auto max-h-[calc(100dvh-24px)] w-full max-w-[460px] overflow-y-auto rounded-3xl border border-gold/55 bg-[#20111f] p-5 text-center text-ivory shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-6">
            <p className="m-0 text-xs font-semibold tracking-[0.16em] text-gold">
              XIN CHÚC MỪNG!
            </p>
            <h2 className="year-display mt-1 mb-1.5 font-display text-3xl font-bold sm:text-4xl">
              Đến kịp giao thừa
            </h2>
            <p className="m-0 text-sm text-ivory/90">
              Bạn đã vượt qua Đại lộ kẹt xe và nhặt được{" "}
              <strong className="text-gold">{luckyCount}</strong> vật phẩm may mắn.
            </p>

            <div className="mt-4 rounded-2xl border border-gold/45 bg-[#150b16] p-3.5 text-center">
              <p className="m-0 flex items-center justify-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] text-gold">
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                MẬT MÃ VÀO QUẢNG TRƯỜNG GIAO THỪA
              </p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <code className="rounded-lg border border-gold/35 bg-[#291628] px-3 py-1 font-mono text-base font-bold tracking-wider text-[#ffe5b4]">
                  {PLAZA_ACCESS_PASSWORD}
                </code>
                <button
                  type="button"
                  onClick={handleCopyPassword}
                  aria-label="Sao chép mật mã Quảng trường"
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-gold/35 bg-[#2d182b] px-2.5 text-xs font-medium text-gold hover:bg-[#3d213a] cursor-pointer"
                >
                  {passwordCopied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{passwordCopied ? "Đã chép" : "Chép"}</span>
                </button>
              </div>
              <p className="mt-1.5 mb-0 text-[11px] text-muted">
                Lưu lại mật mã để lần sau vào thẳng Quảng trường không cần chạy lại!
              </p>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => setCertificateOpen(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-gold/40 bg-[#2d182b] px-4 text-xs font-semibold text-gold hover:bg-[#3d213a] cursor-pointer"
              >
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>Chứng nhận</span>
              </button>
              <button
                type="button"
                onClick={handleGoToPlaza}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-5 text-xs font-semibold text-[#2d1720] cursor-pointer"
              >
                <span>Vào Quảng trường giao thừa</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Midnight modal: 00:00 Celebration */}
      {midnightModalOpen && !arrivedModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chúc mừng năm mới 2027"
          className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-[#09040b]/78 p-3 sm:p-4"
        >
          <div className="my-auto max-h-[calc(100dvh-24px)] w-full max-w-[500px] overflow-y-auto rounded-3xl border border-gold/60 bg-[#20111f] p-5 text-center text-ivory shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-6">
            <p className="m-0 text-xs font-semibold tracking-[0.18em] text-gold">
              CHÚC MỪNG NĂM MỚI 2027
            </p>
            <h2 className="year-display mt-1 mb-2 font-display text-2xl font-bold sm:text-3xl">
              {isSelfArrived
                ? "Bạn đã kịp đón 2027!"
                : "Không đến được countdown, nhưng countdown đã đến với bạn!"}
            </h2>
            <p className="m-0 text-sm text-muted">
              Danh hiệu nhận được:{" "}
              <strong className="text-gold">{TRAFFIC_TITLES[currentTitle].label}</strong>
            </p>
            <p className="mt-1 mb-0 text-xs italic text-ivory/80">
              “{TRAFFIC_TITLES[currentTitle].quote}”
            </p>

            <div className="mt-4 rounded-2xl border border-gold/45 bg-[#150b16] p-3 text-center">
              <p className="m-0 flex items-center justify-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] text-gold">
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                MẬT MÃ VÀO QUẢNG TRƯỜNG GIAO THỪA
              </p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <code className="rounded-lg border border-gold/35 bg-[#291628] px-3 py-1 font-mono text-base font-bold tracking-wider text-[#ffe5b4]">
                  {PLAZA_ACCESS_PASSWORD}
                </code>
                <button
                  type="button"
                  onClick={handleCopyPassword}
                  aria-label="Sao chép mật mã Quảng trường"
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-gold/35 bg-[#2d182b] px-2.5 text-xs font-medium text-gold hover:bg-[#3d213a] cursor-pointer"
                >
                  {passwordCopied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{passwordCopied ? "Đã chép" : "Chép"}</span>
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  midnightPausedRef.current = false;
                  setMidnightModalOpen(false);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-gold/35 bg-[#2a1728] px-4 text-xs font-medium text-ivory hover:bg-[#3a2037] cursor-pointer"
              >
                <span>Đi tiếp</span>
              </button>
              <button
                type="button"
                onClick={() => setCertificateOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-gold/45 bg-[#321b30] px-4 text-xs font-semibold text-gold hover:bg-[#41233e] cursor-pointer"
              >
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>Tải chứng nhận</span>
              </button>
              <button
                type="button"
                onClick={handleGoToPlaza}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-5 text-xs font-semibold text-[#2d1720] cursor-pointer"
              >
                <span>Sang Quảng trường</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      <TrafficCertificateDialog
        open={certificateOpen}
        playerName={playerName}
        titleId={currentTitle}
        vehicle={activeVehicle}
        distanceMeters={distanceTraveled}
        luckyCollected={luckyCount}
        hornsCount={hornsCount}
        onClose={() => setCertificateOpen(false)}
      />
    </div>
  );
}
