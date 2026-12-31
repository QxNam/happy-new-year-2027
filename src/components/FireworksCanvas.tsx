import { useEffect, useRef } from "react";
import { FireworksEngine, type PaceMode, type SkyPoint } from "../utils/fireworksEngine";

interface FireworksCanvasProps {
  engineRef: React.MutableRefObject<FireworksEngine | null>;
  autoplay: boolean;
  pace: PaceMode;
  waterReflection?: boolean;
  onFinaleChange: (active: boolean) => void;
  onBurstSound: (scale: number) => void;
}

export function FireworksCanvas({
  engineRef,
  autoplay,
  pace,
  waterReflection = true,
  onFinaleChange,
  onBurstSound,
}: FireworksCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onFinaleChange, onBurstSound });
  callbacksRef.current = { onFinaleChange, onBurstSound };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let engine: FireworksEngine | null = null;
    try {
      engine = new FireworksEngine(canvas, {
        onFinaleChange: (active) => callbacksRef.current.onFinaleChange(active),
        onBurstSound: (scale) => callbacksRef.current.onBurstSound(scale),
      });
      engineRef.current = engine;
    } catch {
      engineRef.current = null;
    }

    return () => {
      engine?.destroy();
      engineRef.current = null;
    };
  }, [engineRef]);

  useEffect(() => {
    engineRef.current?.setAutoplay(autoplay);
  }, [autoplay, engineRef]);

  useEffect(() => {
    engineRef.current?.setPace(pace);
  }, [pace, engineRef]);

  useEffect(() => {
    engineRef.current?.setWaterReflection(waterReflection);
  }, [waterReflection, engineRef]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="fireworks-canvas"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
}

interface SkyInteractionLayerProps {
  engineRef: React.MutableRefObject<FireworksEngine | null>;
}

export function SkyInteractionLayer({ engineRef }: SkyInteractionLayerProps) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef<{ pointerId: number; points: SkyPoint[]; moved: boolean } | null>(null);

  const getSkyPoint = (clientX: number, clientY: number): SkyPoint => {
    const host = layerRef.current?.closest("[data-celebration-root]");
    const rect = (host || layerRef.current)?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return { x: 0.5, y: 0.35 };
    }
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    const point = getSkyPoint(event.clientX, event.clientY);
    drawingRef.current = { pointerId: event.pointerId, points: [point], moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    engineRef.current?.setActiveTrail([point]);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const active = drawingRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const point = getSkyPoint(event.clientX, event.clientY);
    const last = active.points[active.points.length - 1];
    const dist = Math.hypot(point.x - last.x, point.y - last.y);
    if (dist < 0.015) return;
    active.moved = true;
    active.points.push(point);
    if (active.points.length > 90) active.points.splice(1, 1);
    engineRef.current?.setActiveTrail(active.points);
  };

  const finishPointer = (event: React.PointerEvent<HTMLDivElement>, shouldLaunch: boolean) => {
    const active = drawingRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drawingRef.current = null;
    if (!shouldLaunch) {
      engineRef.current?.setActiveTrail(null);
      return;
    }
    if (active.moved && active.points.length > 1) {
      engineRef.current?.commitTrail(active.points);
    } else {
      engineRef.current?.setActiveTrail(null);
      const point = getSkyPoint(event.clientX, event.clientY);
      engineRef.current?.launchAt(point.x, point.y, 1.12);
    }
  };

  return (
    <div
      ref={layerRef}
      data-testid="sky-drawing-surface"
      aria-hidden="true"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, true)}
      onPointerCancel={(e) => finishPointer(e, false)}
      onLostPointerCapture={(e) => finishPointer(e, false)}
      className="absolute inset-0 z-0 cursor-crosshair touch-pinch-zoom"
    />
  );
}
