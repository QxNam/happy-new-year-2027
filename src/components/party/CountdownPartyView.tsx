import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  MessageCircle,
  Music,
  Send,
  Share2,
  Sparkles,
  Timer,
  Users,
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
import type { FireworksEngine } from "../../utils/fireworksEngine";
import { PartyJoinCard, type PartyJoinProfile } from "./PartyJoinCard";
import {
  computePlazaLayout,
  drawAvatar,
  drawFireworkOrb,
  drawPickupEffect,
  drawPlazaBackdrop,
  screenToWorld,
  type PickupEffect,
  type RenderPlayer,
} from "./partyDraw";

interface CountdownPartyViewProps {
  engineRef: React.MutableRefObject<FireworksEngine | null>;
  initialRoomId?: string;
  initialName?: string;
  autoJoinProfile?: (PartyJoinProfile & { initialFireworks?: number }) | null;
  onJoinedChange?: (joined: boolean) => void;
  onExit: () => void;
  onPlayBurstSound?: (scale: number) => void;
}

const QUICK_PHRASES = ["Chúc mừng năm mới!", "Đẹp quá!", "Sắp giao thừa rồi!", "Cùng nhảy nào!"];

export function CountdownPartyView({
  engineRef,
  initialRoomId = DEFAULT_ROOM_ID,
  initialName = "",
  autoJoinProfile = null,
  onJoinedChange,
  onExit,
  onPlayBurstSound,
}: CountdownPartyViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const profileRef = useRef<(PartyJoinProfile & { initialFireworks?: number }) | null>(null);
  const autoJoinSentRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const unmountedRef = useRef(false);

  // Real-time simulation state stored in refs for silky 60fps canvas loop
  const playersRef = useRef<Map<string, RenderPlayer>>(new Map());
  const orbsRef = useRef<Map<string, FireworkOrb>>(new Map());
  const pickupsRef = useRef<PickupEffect[]>([]);
  const selfIdRef = useRef<string | null>(null);
  const targetPosRef = useRef<{ x: number; y: number } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const lastMoveEmitRef = useRef(0);
  const phaseRef = useRef<PartyPhase>("gathering");
  const serverOffsetRef = useRef(0);
  const soundCbRef = useRef(onPlayBurstSound);
  soundCbRef.current = onPlayBurstSound;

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

  const sendEvent = useCallback((event: PartyClientEvent) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    }
  }, []);

  const syncPlayerCount = useCallback(() => {
    setPlayerCount(playersRef.current.size);
  }, []);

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
        // Idempotent guard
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
        engineRef.current?.triggerPartyFinale(event.finale.intensity);
        soundCbRef.current?.(1.4);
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
    [engineRef, syncPlayerCount]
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

  // Cleanup socket on unmount
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      onJoinedChange?.(false);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [onJoinedChange]);

  // Sync plaza joined state with parent backdrop positioning
  useEffect(() => {
    onJoinedChange?.(joined);
  }, [joined, onJoinedChange]);

  // Countdown tick display synced to server clock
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

  // Keyboard movement & dance shortcut
  useEffect(() => {
    if (!joined) return;
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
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

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      keysRef.current.clear();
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

      // Update local player movement from keyboard or click-target
      if (self) {
        let vx = 0;
        let vy = 0;
        const keys = keysRef.current;
        if (keys.has("arrowleft") || keys.has("a")) vx -= 1;
        if (keys.has("arrowright") || keys.has("d")) vx += 1;
        if (keys.has("arrowup") || keys.has("w")) vy -= 1;
        if (keys.has("arrowdown") || keys.has("s")) vy += 1;

        let moved = false;
        if (vx !== 0 || vy !== 0) {
          const mag = Math.hypot(vx, vy);
          const next = clampPlazaPosition(
            self.x + (vx / mag) * PLAYER_SPEED * dt,
            self.y + (vy / mag) * PLAYER_SPEED * dt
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
            const step = Math.min(dist, PLAYER_SPEED * dt);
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

      ctx.clearRect(0, 0, width, height);
      const layout = computePlazaLayout(width, height);
      drawPlazaBackdrop(ctx, width, height, layout, now, phaseRef.current === "finale");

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

      // Depth-sort avatars by Y coordinate so closer ones stand in front
      const sortedPlayers = Array.from(playersRef.current.values()).sort(
        (a, b) => a.renderY - b.renderY
      );
      for (const p of sortedPlayers) {
        drawAvatar(ctx, p, p.id === selfId, layout, now);
      }

      // Pickup pop animations
      pickupsRef.current = pickupsRef.current.filter((e) => now - e.startedAt < 550);
      for (const eff of pickupsRef.current) {
        drawPickupEffect(ctx, eff, layout, now);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [joined, sendEvent]);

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
    targetPosRef.current = clampPlazaPosition(world.x, world.y);
  };

  const handleToggleDance = () => {
    const next = !dancing;
    setDancing(next);
    const self = selfIdRef.current ? playersRef.current.get(selfIdRef.current) : undefined;
    if (self) self.dancing = next;
    sendEvent({ type: "dance", active: next });
  };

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
      <div className="relative z-10 grid min-h-[100dvh] w-full place-items-center px-4 py-8">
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

  return (
    <div
      data-testid="countdown-party-view"
      data-party-phase={phase}
      className="relative z-10 flex min-h-[100dvh] w-full flex-col justify-between"
    >
      {/* Interactive full-viewport plaza canvas */}
      <canvas
        ref={canvasRef}
        data-testid="party-plaza-canvas"
        onPointerDown={handleCanvasPointerDown}
        className="absolute inset-0 z-0 h-full w-full cursor-pointer touch-none"
      />

      {/* Top HUD */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-gold/25 bg-[#190d19]/82 px-3 py-2.5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-gold/35 bg-[#2a1728] px-3 text-xs font-medium text-gold hover:bg-[#3a2037] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thoát</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-ivory/90 sm:text-sm">
            <Users className="h-4 w-4 text-gold" aria-hidden="true" />
            <span className="font-semibold tabular-nums">{playerCount} người</span>
            <span className="hidden text-gold/45 sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden text-xs text-muted sm:inline">Phòng: {roomId}</span>
          </div>
        </div>

        {/* Shared fireworks goal progress */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs text-ivory">
            <Sparkles className="h-4 w-4 text-gold" aria-hidden="true" />
            <span className="font-semibold tabular-nums">
              {collectedTotal}/{goal}
            </span>
            <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-[#351e34] sm:block">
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
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-3.5 text-xs font-semibold text-[#2d1720] disabled:opacity-55 cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {phase === "countdown" && remainingSec !== null
                ? `Còn ${remainingSec}s`
                : phase === "finale"
                  ? "Đang đại tiệc!"
                  : "Đếm ngược 10s"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-gold/40 bg-[#2a1728] px-3 text-xs font-medium text-gold hover:bg-[#3a2037] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            {inviteCopied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Đã sao chép</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Mời bạn</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Center sky countdown or grand finale celebration banner */}
      <div className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-start px-4 pt-6 text-center sm:pt-10">
        {phase === "countdown" && remainingSec !== null && (
          <div className="animate-wish-appear rounded-3xl border border-gold/45 bg-[#1b0e1b]/80 px-8 py-4 shadow-[0_18px_60px_rgba(8,4,10,0.65)]">
            <p className="m-0 text-xs font-semibold tracking-[0.18em] text-gold">
              CÙNG ĐẾM NGƯỢC
            </p>
            <p className="year-display m-0 font-display text-7xl font-bold leading-none tabular-nums sm:text-8xl">
              {remainingSec}
            </p>
          </div>
        )}

        {phase === "finale" && finale && (
          <div className="animate-wish-appear max-w-[540px] rounded-3xl border border-gold/55 bg-[#1e0f1e]/86 px-7 py-5 shadow-[0_18px_70px_rgba(8,4,10,0.72)]">
            <p className="m-0 text-xs font-semibold tracking-[0.18em] text-gold">
              ĐẠI TIỆC PHÁO HOA 2027
            </p>
            <h2 className="year-display mt-1 mb-2 font-display text-3xl font-bold sm:text-4xl">
              Chúc mừng năm mới!
            </h2>
            <p className="m-0 text-sm text-ivory/90">
              Cả phòng đã gom được <strong className="text-gold">{finale.totalFireworks}</strong> pháo hoa cho đêm giao thừa.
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

      {/* Collapsible chat history drawer */}
      {chatDrawerOpen && (
        <aside
          aria-label="Lịch sử trò chuyện phòng"
          className="fixed right-3 bottom-[118px] z-30 flex max-h-[260px] w-[min(320px,calc(100%-24px))] flex-col rounded-2xl border border-gold/35 bg-[#1e101d]/94 p-3 shadow-[0_16px_50px_rgba(8,4,10,0.78)] sm:right-6 sm:bottom-[86px]"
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
          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {messages.length === 0 ? (
              <p className="m-0 py-3 text-center text-muted">Chưa có tin nhắn. Hãy chào mọi người!</p>
            ) : (
              messages.map((m) => (
                <p key={m.id} className="m-0 leading-snug text-ivory/90">
                  <strong className="text-gold">{m.name}:</strong> {m.text}
                </p>
              ))
            )}
          </div>
        </aside>
      )}

      {/* Bottom control dock */}
      <footer className="relative z-20 flex flex-col gap-2 border-t border-gold/25 bg-[#190d19]/88 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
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
            className="min-h-[42px] min-w-0 flex-1 rounded-full border border-gold/30 bg-[#120a13] px-4 text-sm text-ivory placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-gold"
          />
          <button
            type="submit"
            aria-label="Gửi tin nhắn"
            className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full border border-gold/45 bg-gold text-[#2d1720] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <div className="hidden items-center gap-1.5 lg:flex">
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
            aria-pressed={dancing}
            onClick={handleToggleDance}
            className={`inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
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
            onClick={() => setChatDrawerOpen((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full border border-gold/35 bg-[#2a1728] px-3.5 text-xs font-medium text-ivory/90 hover:bg-[#3a2037] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            <MessageCircle className="h-4 w-4 text-gold" aria-hidden="true" />
            <span className="tabular-nums">{messages.length}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
