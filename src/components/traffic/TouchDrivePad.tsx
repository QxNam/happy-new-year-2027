import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";

interface TouchDrivePadProps {
  compact?: boolean;
  onDirectionChange: (dx: number, dy: number) => void;
}

export function TouchDrivePad({ compact = false, onDirectionChange }: TouchDrivePadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const maxRadius = compact ? 34 : 42;
  const deadZone = 7;

  const resetStick = useCallback(() => {
    activePointerIdRef.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onDirectionChange(0, 0);
  }, [onDirectionChange]);

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rawDx = clientX - cx;
      const rawDy = clientY - cy;
      const dist = Math.hypot(rawDx, rawDy);

      if (dist < deadZone) {
        setKnobOffset({ x: rawDx * 0.4, y: rawDy * 0.4 });
        onDirectionChange(0, 0);
        return;
      }

      const clampedDist = Math.min(maxRadius, dist);
      const nx = rawDx / dist;
      const ny = rawDy / dist;
      setKnobOffset({ x: nx * clampedDist, y: ny * clampedDist });
      onDirectionChange(nx, ny);
    },
    [maxRadius, onDirectionChange]
  );

  // Always release stick if window loses focus or visibility
  useEffect(() => {
    const handleBlur = () => resetStick();
    window.addEventListener("blur", handleBlur);
    return () => window.removeEventListener("blur", handleBlur);
  }, [resetStick]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
      return;
    }
    activePointerIdRef.current = e.pointerId;
    setActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on older mobile browsers.
    }
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    resetStick();
  };

  const sizeClass = compact ? "h-[112px] w-[112px]" : "h-[132px] w-[132px]";
  const knobClass = compact ? "h-11 w-11" : "h-12 w-12";

  return (
    <div
      ref={padRef}
      role="application"
      aria-label="Cần điều khiển di chuyển"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={resetStick}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={`game-control relative grid place-items-center rounded-full border-2 backdrop-blur-sm transition-colors ${sizeClass} ${
        active
          ? "border-gold/85 bg-[#251226]/72 shadow-[0_0_28px_rgba(255,212,138,0.34)]"
          : "border-gold/45 bg-[#1b0d1d]/58 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
      }`}
    >
      {/* Subtle cross guide ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-gold/20"
      />

      {/* Directional chevron markers (non-text SVG so zero copy/select possible) */}
      <ChevronUp
        aria-hidden="true"
        className={`pointer-events-none absolute top-1.5 h-4 w-4 transition-colors ${
          knobOffset.y < -10 ? "text-gold scale-110" : "text-gold/60"
        }`}
      />
      <ChevronDown
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1.5 h-4 w-4 transition-colors ${
          knobOffset.y > 10 ? "text-gold scale-110" : "text-gold/60"
        }`}
      />
      <ChevronLeft
        aria-hidden="true"
        className={`pointer-events-none absolute left-1.5 h-4 w-4 transition-colors ${
          knobOffset.x < -10 ? "text-gold scale-110" : "text-gold/60"
        }`}
      />
      <ChevronRight
        aria-hidden="true"
        className={`pointer-events-none absolute right-1.5 h-4 w-4 transition-colors ${
          knobOffset.x > 10 ? "text-gold scale-110" : "text-gold/60"
        }`}
      />

      {/* Smooth floating thumb knob */}
      <div
        aria-hidden="true"
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`pointer-events-none grid place-items-center rounded-full border-2 transition-shadow ${knobClass} ${
          active
            ? "border-[#fff2cc] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] shadow-[0_0_20px_rgba(255,212,138,0.65)]"
            : "border-gold/70 bg-gradient-to-br from-[#3a1f36]/95 to-[#241122]/95"
        }`}
      >
        <span
          className={`h-2.5 w-2.5 rounded-full ${
            active ? "bg-[#2d1720]" : "bg-gold/80"
          }`}
        />
      </div>
    </div>
  );
}
