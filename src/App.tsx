import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Flame, PenLine, Shuffle, Sparkles, Unlock, Users } from "lucide-react";
import { FireworksCanvas, SkyInteractionLayer } from "./components/FireworksCanvas";
import { FooterControls } from "./components/FooterControls";
import { HeaderBar } from "./components/HeaderBar";
import { IncomingCardDialog } from "./components/IncomingCardDialog";
import { CountdownPartyView } from "./components/party/CountdownPartyView";
import type { PartyJoinProfile } from "./components/party/PartyJoinCard";
import { PartyModePickerModal } from "./components/PartyModePickerModal";
import { TrafficView } from "./components/traffic/TrafficView";
import { WishComposerDialog } from "./components/WishComposerDialog";
import { WishRevealCard } from "./components/WishRevealCard";
import { DEFAULT_ROOM_ID, sanitizeRoomId } from "./shared/partyTypes";
import {
  formatCountdownLabel,
  getCountdownParts,
  getMidnightCelebrationRemainingMs,
  isPlazaAutoUnlocked,
  NEW_YEAR_2027_UTC_MS,
  PLAZA_AUTO_UNLOCK_MS,
} from "./utils/countdown";
import type { FireworksEngine, PaceMode } from "./utils/fireworksEngine";
import { FestiveAudioEngine, type MusicTrack } from "./utils/musicEngine";
import { loadPlayerSession, savePlayerSession, type PlayerSession } from "./utils/playerSession";
import {
  isValidScene,
  MAX_RECIPIENT_LENGTH,
  pickRandomWish,
  readSharedWish,
  TONE_OPTIONS,
  type SceneId,
  type WishCardData,
  type WishTone,
} from "./utils/wishes";

const SCENE_STORAGE_KEY = "phao-hoa-2027-scene-v2";
const PLAZA_UNLOCKED_STORAGE_KEY = "phao-hoa-2027-plaza-unlocked";

function loadInitialScene(): SceneId {
  try {
    const saved = window.localStorage.getItem(SCENE_STORAGE_KEY);
    return isValidScene(saved) ? saved : "hanoi";
  } catch {
    return "hanoi";
  }
}

function loadPlazaUnlocked(): boolean {
  try {
    return window.localStorage.getItem(PLAZA_UNLOCKED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export default function App() {
  const engineRef = useRef<FireworksEngine | null>(null);
  const audioRef = useRef<FestiveAudioEngine | null>(null);

  const [scene, setScene] = useState<SceneId>(loadInitialScene);
  const [autoplay, setAutoplay] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [pace, setPace] = useState<PaceMode>("party");
  const [finaleActive, setFinaleActive] = useState(false);

  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicTrack, setMusicTrack] = useState<MusicTrack>("mua-xuan-dau-tien");
  const [musicError, setMusicError] = useState("");

  const [recipient, setRecipient] = useState("");
  const [tone, setTone] = useState<WishTone>("warm");
  const [activeWish, setActiveWish] = useState<WishCardData | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [incomingWish, setIncomingWish] = useState<WishCardData | null>(null);
  const [uiHidden, setUiHidden] = useState(false);
  const [plazaUnlocked, setPlazaUnlocked] = useState<boolean>(loadPlazaUnlocked);
  const [promptPlazaPassword, setPromptPlazaPassword] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("party") === "1" && !loadPlazaUnlocked() && !isPlazaAutoUnlocked(Date.now());
  });
  const [appMode, setAppMode] = useState<"home" | "plaza" | "traffic">(() => {
    if (typeof window === "undefined") return "home";
    const params = new URLSearchParams(window.location.search);
    if (params.get("traffic") === "1") return "traffic";
    if (params.get("autostart") === "1") return "plaza";
    if (params.get("party") === "1" && (loadPlazaUnlocked() || isPlazaAutoUnlocked(Date.now()))) {
      return "plaza";
    }
    return "home";
  });
  const [modePickerOpen, setModePickerOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("party") === "1" && !loadPlazaUnlocked() && !isPlazaAutoUnlocked(Date.now());
  });
  const [partyJoined, setPartyJoined] = useState(false);
  const [trafficJoined, setTrafficJoined] = useState(false);
  const [autoJoinProfile, setAutoJoinProfile] = useState<
    (PartyJoinProfile & { initialFireworks?: number }) | null
  >(null);
  const [partyRoomId, setPartyRoomId] = useState<string>(() => {
    if (typeof window === "undefined") return DEFAULT_ROOM_ID;
    const params = new URLSearchParams(window.location.search);
    return sanitizeRoomId(params.get("room") ?? DEFAULT_ROOM_ID);
  });
  const [playerSession, setPlayerSession] = useState<PlayerSession>(() =>
    loadPlayerSession("", DEFAULT_ROOM_ID)
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const homeMidnightTriggeredRef = useRef(false);

  const countdownParts = getCountdownParts(nowMs);
  const countdownText = formatCountdownLabel(countdownParts);
  const msToMidnight = NEW_YEAR_2027_UTC_MS - nowMs;
  const autoUnlockedByCountdown = isPlazaAutoUnlocked(nowMs);
  const effectivePlazaUnlocked = plazaUnlocked || autoUnlockedByCountdown;
  const homeFinal30Unlocked = msToMidnight > 0 && msToMidnight <= PLAZA_AUTO_UNLOCK_MS;
  const homeFinal10Sec =
    msToMidnight > 0 && msToMidnight <= 10_000 ? Math.ceil(msToMidnight / 1000) : null;

  // Initialize audio engine once
  useEffect(() => {
    const audio = new FestiveAudioEngine();
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Update New Year 2027 clock (250ms precision during final 60s & 10-min celebration)
  useEffect(() => {
    const isNearMidnight =
      msToMidnight <= 60_000 && msToMidnight >= -10 * 60_000 - 2000;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, isNearMidnight ? 250 : 1000);
    return () => window.clearInterval(timer);
  }, [msToMidnight <= 60_000 && msToMidnight >= -10 * 60_000 - 2000]);

  // Dismiss password gate automatically when entering the final 30s before midnight
  useEffect(() => {
    if (autoUnlockedByCountdown && promptPlazaPassword) {
      setPromptPlazaPassword(false);
    }
  }, [autoUnlockedByCountdown, promptPlazaPassword]);

  // Trigger 10-minute midnight fireworks show on Home screen at exact 00:00
  useEffect(() => {
    if (appMode !== "home") return;
    const remMs = getMidnightCelebrationRemainingMs(nowMs);
    if (remMs > 0 && !homeMidnightTriggeredRef.current) {
      homeMidnightTriggeredRef.current = true;
      engineRef.current?.startMidnightCelebration(remMs);
      audioRef.current?.playCheer();
    }
  }, [appMode, nowMs]);

  // Listen for shared wish hash URLs
  useEffect(() => {
    const checkHash = () => {
      const parsed = readSharedWish(window.location.hash);
      setIncomingWish(parsed);
    };
    checkHash();
    window.addEventListener("hashchange", checkHash);
    return () => window.removeEventListener("hashchange", checkHash);
  }, []);

  // Restore home UI when pressing Escape
  useEffect(() => {
    if (appMode !== "home" || !uiHidden) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setUiHidden(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [appMode, uiHidden]);

  const handleSceneChange = useCallback((nextScene: SceneId) => {
    setScene(nextScene);
    try {
      window.localStorage.setItem(SCENE_STORAGE_KEY, nextScene);
    } catch {
      // Scene still updates in memory if storage is blocked.
    }
  }, []);

  const unlockPlaza = useCallback(() => {
    setPlazaUnlocked(true);
    try {
      window.localStorage.setItem(PLAZA_UNLOCKED_STORAGE_KEY, "1");
    } catch {
      // Still unlocked for the active session.
    }
  }, []);

  const handleBurstSound = useCallback((scale: number) => {
    audioRef.current?.playFireworkBurst(scale);
  }, []);

  const handleHornSound = useCallback((freq: number, isCar: boolean) => {
    audioRef.current?.playHorn(freq, isCar);
  }, []);

  const handlePickupSound = useCallback(() => {
    audioRef.current?.playPickupChime();
  }, []);

  const handleCheerSound = useCallback(() => {
    audioRef.current?.playCheer();
  }, []);

  const handleSessionUpdate = useCallback((patch: Partial<PlayerSession>) => {
    setPlayerSession((prev) => {
      const next = savePlayerSession({ ...prev, ...patch });
      if (patch.soundEnabled !== undefined) {
        audioRef.current?.setSfxEnabled(patch.soundEnabled);
      }
      return next;
    });
  }, []);

  const handleMusicToggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    setMusicError("");
    if (audio.isPlaying()) {
      audio.stop();
      setMusicPlaying(false);
      return;
    }
    const ok = await audio.start();
    if (!ok) {
      setMusicError("Trình duyệt không hỗ trợ phát âm thanh.");
      setMusicPlaying(false);
      return;
    }
    setMusicPlaying(true);
  }, []);

  const handleTrackChange = useCallback((nextTrack: MusicTrack) => {
    setMusicTrack(nextTrack);
    audioRef.current?.setTrack(nextTrack);
  }, []);

  const handleLaunchWishCard = useCallback((wish: WishCardData) => {
    setActiveWish(wish);
    setComposerOpen(false);
    setIncomingWish(null);
    engineRef.current?.launchWishShow(wish.tone);
  }, []);

  const handleQuickRandomWish = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const message = pickRandomWish(tone, activeWish?.message);
      handleLaunchWishCard({
        message,
        to: recipient.trim(),
        tone,
        scene,
      });
    },
    [tone, activeWish?.message, recipient, scene, handleLaunchWishCard]
  );

  const handleShuffleActiveWish = useCallback(() => {
    if (!activeWish) return;
    const nextMessage = pickRandomWish(activeWish.tone, activeWish.message);
    const nextWish: WishCardData = { ...activeWish, message: nextMessage };
    setActiveWish(nextWish);
    engineRef.current?.launchWishShow(nextWish.tone);
  }, [activeWish]);

  const handleOpenIncoming = useCallback(() => {
    if (!incomingWish) return;
    handleSceneChange(incomingWish.scene);
    setRecipient(incomingWish.to);
    setTone(incomingWish.tone);
    handleLaunchWishCard(incomingWish);
  }, [incomingWish, handleSceneChange, handleLaunchWishCard]);

  const handleDismissIncoming = useCallback(() => {
    setIncomingWish(null);
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  const handleToggleFinale = useCallback(() => {
    engineRef.current?.toggleFinale();
  }, []);

  const activeScene: SceneId = appMode === "plaza" || appMode === "traffic" ? "hanoi" : scene;
  const inPartyPlaza = appMode === "plaza" && partyJoined;
  const inTrafficRoad = appMode === "traffic" && trafficJoined;

  const clearModeQueryParams = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("party");
    url.searchParams.delete("traffic");
    url.searchParams.delete("autostart");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, []);

  const homeUiHidden = appMode === "home" && uiHidden;

  return (
    <div
      data-celebration-root
      data-scene={activeScene}
      data-finale={finaleActive ? "true" : "false"}
      data-ui-hidden={homeUiHidden ? "true" : "false"}
      className={`relative isolate grid min-h-[100dvh] overflow-hidden bg-night text-ivory ${
        homeUiHidden ? "grid-rows-[1fr]" : "grid-rows-[auto_1fr_auto]"
      }`}
    >
      {/* Cross-fading authentic Saigon & Hanoi (Hồ Gươm) New Year skyline backdrops */}
      {!inPartyPlaza && !inTrafficRoad && (
        <div aria-hidden="true" className="scene-saigon pointer-events-none absolute inset-0 -z-20" />
      )}
      {!inTrafficRoad && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 -z-20 transition-opacity duration-500 ${
            inPartyPlaza ? "scene-hanoi-party" : "scene-hanoi bottom-0"
          } ${activeScene === "hanoi" ? "opacity-100" : "opacity-0"}`}
        />
      )}

      {/* Interactive Fireworks Canvas (unmounted while driving so only 1 full-screen canvas composites) */}
      {!inTrafficRoad && (
        <FireworksCanvas
          engineRef={engineRef}
          autoplay={autoplay}
          pace={pace}
          waterReflection={!inPartyPlaza}
          onFinaleChange={setFinaleActive}
          onBurstSound={handleBurstSound}
        />
      )}

      {appMode === "plaza" ? (
        <CountdownPartyView
          engineRef={engineRef}
          initialRoomId={partyRoomId}
          initialName={autoJoinProfile?.name || recipient || playerSession.name}
          autoJoinProfile={autoJoinProfile}
          onJoinedChange={setPartyJoined}
          onPlayBurstSound={handleBurstSound}
          onPlayPickupSound={handlePickupSound}
          onPlayCheerSound={handleCheerSound}
          onExit={() => {
            setPartyJoined(false);
            setAutoJoinProfile(null);
            setAppMode("home");
            clearModeQueryParams();
          }}
        />
      ) : appMode === "traffic" ? (
        <TrafficView
          engineRef={engineRef}
          initialSession={{
            ...playerSession,
            name: playerSession.name || recipient,
            roomId: partyRoomId,
          }}
          onSessionUpdate={handleSessionUpdate}
          onPlayHorn={handleHornSound}
          onPlayPickup={handlePickupSound}
          onPlayCheer={handleCheerSound}
          onPlayBurstSound={handleBurstSound}
          onJoinedChange={setTrafficJoined}
          onTransferToPlaza={(payload) => {
            unlockPlaza();
            setTrafficJoined(false);
            setPartyRoomId(payload.roomId);
            setRecipient(payload.name);
            setAutoJoinProfile(payload);
            setAppMode("plaza");
            const url = new URL(window.location.href);
            url.searchParams.delete("traffic");
            url.searchParams.set("party", "1");
            url.searchParams.set("room", payload.roomId);
            window.history.replaceState(null, "", url.pathname + url.search + url.hash);
          }}
          onExit={() => {
            setTrafficJoined(false);
            setAppMode("home");
            clearModeQueryParams();
          }}
        />
      ) : (
        <>
          {!uiHidden && (
            <HeaderBar
              scene={scene}
              onSceneChange={handleSceneChange}
              onHideUi={() => setUiHidden(true)}
              isNewYearReached={countdownParts.reached}
            />
          )}

          {uiHidden && (
            <div className="fixed top-4 right-[clamp(16px,4.4vw,72px)] z-30 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setUiHidden(false)}
                aria-label="Hiện lại giao diện"
                title="Hiện lại giao diện (Esc)"
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border border-gold/35 bg-plum/70 px-3.5 text-xs font-medium text-ivory/90 backdrop-blur-md transition-all hover:border-gold/70 hover:bg-plum/95 hover:text-gold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory sm:min-h-[36px] sm:text-[13px]"
              >
                <Eye className="h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
                <span>Hiện giao diện</span>
              </button>
            </div>
          )}

          <main className="relative z-10 grid place-items-center px-[clamp(16px,4.4vw,72px)] py-6 sm:py-10">
        <SkyInteractionLayer engineRef={engineRef} />

        {/* Final 10-second prominent countdown overlay on Home screen */}
        {homeFinal10Sec !== null && (
          <div className="pointer-events-none fixed inset-x-0 top-20 z-30 flex justify-center px-4">
            <div className="animate-wish-appear rounded-3xl border border-gold/70 bg-[#1b0e1b]/88 px-10 py-5 text-center shadow-[0_22px_80px_rgba(8,4,10,0.8)] backdrop-blur-sm">
              <p className="m-0 text-xs font-semibold tracking-[0.22em] text-gold">
                10 GIÂY CUỐI ĐẾN 00:00 · 2027
              </p>
              <p className="year-display m-0 font-display text-8xl font-bold leading-none tabular-nums sm:text-9xl">
                {homeFinal10Sec}
              </p>
            </div>
          </div>
        )}

        {uiHidden ? null : !activeWish ? (
          <div className="relative z-10 mx-auto flex w-full max-w-[680px] flex-col items-center text-center">
            <div aria-hidden="true" className="hero-scrim pointer-events-none absolute -inset-x-10 -inset-y-8 -z-10" />

            {homeFinal30Unlocked && (
              <button
                type="button"
                onClick={() => {
                  unlockPlaza();
                  setPromptPlazaPassword(false);
                  setModePickerOpen(false);
                  setAutoJoinProfile(null);
                  setPartyRoomId(playerSession.roomId || DEFAULT_ROOM_ID);
                  setAppMode("plaza");
                }}
                className="mb-3 inline-flex min-h-[38px] animate-wish-appear items-center gap-2 rounded-full border border-[#ffe3ab] bg-gradient-to-r from-[#ffe5b4] to-[#f4b965] px-4 py-1.5 text-xs font-bold text-[#2d1720] shadow-[0_10px_30px_rgba(255,180,92,0.38)] transition-transform hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
              >
                <Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Còn {Math.ceil(msToMidnight / 1000)}s · Quảng trường đã mở khóa! Vào ngay</span>
              </button>
            )}

            <p className="mb-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-medium tracking-[0.14em] text-gold tabular-nums sm:text-[13px]">
              <span>Tết Dương lịch</span>
              <span className="text-gold/55" aria-hidden="true">
                ·
              </span>
              <span>{countdownText}</span>
            </p>

            <h1 className="m-0 font-display text-balance drop-shadow-[0_4px_24px_rgba(16,9,16,0.9)]">
              <span className="block text-[clamp(1.9rem,4.5vw,3.5rem)] font-medium leading-[1.08] tracking-tight text-ivory">
                Chúc mừng năm mới
              </span>
              <span
                aria-label={countdownParts.reached ? "2027" : "2026 chuyển sang 2027"}
                className={`block pt-1 pb-2 text-[clamp(5.2rem,min(19vw,24vh),11.5rem)] font-bold leading-[0.86] tracking-[-0.055em] ${
                  finaleActive ? "year-display-finale" : ""
                }`}
              >
                <span aria-hidden="true" className="inline-flex items-baseline justify-center">
                  <span className="year-display">202</span>
                  <span
                    className={`year-digit-slot relative inline-grid place-items-center align-baseline ${
                      countdownParts.reached ? "year-digit-settled" : "year-digit-rolling"
                    }`}
                  >
                    <span className="invisible col-start-1 row-start-1 select-none">7</span>
                    <span className="year-display year-digit-six pointer-events-none col-start-1 row-start-1 select-none">
                      6
                    </span>
                    <span className="year-display year-digit-seven pointer-events-none col-start-1 row-start-1 select-none">
                      7
                    </span>
                  </span>
                </span>
              </span>
            </h1>

            <p className="mx-auto mt-3 mb-6 max-w-[52ch] text-balance text-sm leading-relaxed text-[#f5e2d8] drop-shadow-[0_2px_12px_rgba(16,9,16,0.9)] sm:text-base">
              Chúc bạn và gia đình một năm mới thật{" "}
              <strong className="font-semibold text-gold">bình&nbsp;an</strong>, dồi dào{" "}
              <strong className="font-semibold text-gold">sức&nbsp;khỏe</strong> và ngập tràn{" "}
              <strong className="font-semibold text-gold">hạnh&nbsp;phúc</strong>.
            </p>

            {/* Recipient Name & Random Wish Form */}
            <form
              onSubmit={handleQuickRandomWish}
              className="w-full max-w-[650px] rounded-2xl border border-gold/35 bg-[#1e111d]/92 p-3 shadow-[0_14px_48px_rgba(10,5,12,0.6)] sm:p-3.5"
            >
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
                <label className="sr-only" htmlFor="hero-recipient">
                  Tên người nhận lời chúc
                </label>
                <input
                  id="hero-recipient"
                  type="text"
                  maxLength={MAX_RECIPIENT_LENGTH}
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="Tên người nhận (ví dụ: qxnam)…"
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-gold/30 bg-[#150d17] px-3.5 text-sm text-ivory placeholder:text-muted/65 focus-visible:outline-2 focus-visible:outline-gold"
                />

                <label className="sr-only" htmlFor="hero-tone">
                  Phong cách lời chúc
                </label>
                <select
                  id="hero-tone"
                  value={tone}
                  onChange={(e) => setTone(e.target.value as WishTone)}
                  className="min-h-[44px] shrink-0 cursor-pointer rounded-xl border border-gold/30 bg-[#170f19]/90 px-3 text-sm text-gold focus-visible:outline-2 focus-visible:outline-gold"
                >
                  {TONE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-5 text-sm font-semibold text-[#2d1720] shadow-[0_6px_24px_rgba(255,173,92,0.28)] transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
                >
                  <Shuffle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Lời chúc ngẫu nhiên</span>
                </button>
              </div>
            </form>

            {/* Primary fireworks & custom card controls */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.launchVolley()}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full border border-gold/40 bg-plum/90 px-5 text-sm font-medium text-ivory transition-colors hover:border-gold/65 hover:bg-plum-soft cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                <span>Bắn pháo hoa</span>
              </button>

              <button
                type="button"
                aria-pressed={finaleActive}
                onClick={handleToggleFinale}
                className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full border px-5 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory ${
                  finaleActive
                    ? "border-gold bg-[#562638] text-gold"
                    : "border-gold/40 bg-plum/90 text-gold hover:border-gold/65 hover:bg-plum-soft"
                }`}
              >
                <Flame className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{finaleActive ? "Dừng cao trào" : "Màn cao trào"}</span>
              </button>

              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full border border-gold/40 bg-plum/90 px-5 text-sm font-medium text-gold transition-colors hover:border-gold/65 hover:bg-plum-soft cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
              >
                <PenLine className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Viết &amp; gửi thiệp</span>
              </button>

              <button
                type="button"
                onClick={() => setModePickerOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full border border-[#ffe3ab]/70 bg-[#3a1f36]/95 px-5 text-sm font-semibold text-gold transition-colors hover:border-gold hover:bg-[#4b2945] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
              >
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Countdown Party</span>
              </button>
            </div>
          </div>
        ) : (
          <WishRevealCard
            wish={activeWish}
            onShuffle={handleShuffleActiveWish}
            onReplayFireworks={() => engineRef.current?.launchWishShow(activeWish.tone)}
            onClose={() => setActiveWish(null)}
          />
        )}
          </main>

          {!uiHidden && (
            <FooterControls
              autoplay={autoplay}
              pace={pace}
              musicPlaying={musicPlaying}
              musicTrack={musicTrack}
              musicError={musicError}
              onAutoplayChange={setAutoplay}
              onPaceChange={setPace}
              onMusicToggle={handleMusicToggle}
              onTrackChange={handleTrackChange}
            />
          )}
        </>
      )}

      <PartyModePickerModal
        open={modePickerOpen}
        countdownText={countdownText}
        plazaUnlocked={effectivePlazaUnlocked}
        autoUnlocked={autoUnlockedByCountdown}
        initialPromptPassword={promptPlazaPassword}
        onUnlockAndEnterPlaza={() => {
          unlockPlaza();
          setPromptPlazaPassword(false);
          setModePickerOpen(false);
          setAutoJoinProfile(null);
          setPartyRoomId(playerSession.roomId || DEFAULT_ROOM_ID);
          setAppMode("plaza");
        }}
        onSelectTraffic={() => {
          setPromptPlazaPassword(false);
          setModePickerOpen(false);
          setPartyRoomId(playerSession.roomId || DEFAULT_ROOM_ID);
          setAppMode("traffic");
        }}
        onClose={() => {
          setPromptPlazaPassword(false);
          setModePickerOpen(false);
        }}
      />

      <WishComposerDialog
        open={composerOpen}
        scene={scene}
        initialRecipient={recipient}
        initialTone={tone}
        onClose={() => setComposerOpen(false)}
        onRecipientChange={setRecipient}
        onToneChange={setTone}
        onLaunchWish={handleLaunchWishCard}
      />

      <IncomingCardDialog
        wish={incomingWish}
        onOpen={handleOpenIncoming}
        onDismiss={handleDismissIncoming}
      />
    </div>
  );
}
