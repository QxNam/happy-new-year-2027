import { Sparkles } from "lucide-react";
import type { SceneId } from "../utils/wishes";

interface HeaderBarProps {
  scene: SceneId;
  onSceneChange: (scene: SceneId) => void;
}

export function HeaderBar({ scene, onSceneChange }: HeaderBarProps) {
  return (
    <header className="relative z-20 mx-[clamp(16px,4.4vw,72px)] grid min-h-[72px] grid-cols-[1fr_auto] items-center gap-3 border-b border-gold/25 py-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:py-0">
      <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-gold/45 text-gold"
          aria-hidden="true"
        >
          <Sparkles className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <span className="font-display text-sm font-semibold tracking-[0.14em] text-ivory sm:text-[15px]">
          Đêm Giao Thừa
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label="Chọn cảnh nền đêm giao thừa"
        className="col-span-2 flex justify-self-center items-center rounded-full border border-gold/35 bg-plum/90 p-0.5 sm:col-span-1"
      >
        <button
          type="button"
          role="radio"
          aria-checked={scene === "saigon"}
          onClick={() => onSceneChange("saigon")}
          className={`min-h-[38px] whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory sm:min-h-[36px] sm:text-[13px] ${
            scene === "saigon"
              ? "bg-gold text-[#2d1720]"
              : "text-muted hover:text-ivory"
          }`}
        >
          Sài Gòn
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={scene === "hanoi"}
          onClick={() => onSceneChange("hanoi")}
          className={`min-h-[38px] whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory sm:min-h-[36px] sm:text-[13px] ${
            scene === "hanoi"
              ? "bg-gold text-[#2d1720]"
              : "text-muted hover:text-ivory"
          }`}
        >
          Hà Nội
        </button>
      </div>

      <div className="col-start-2 row-start-1 justify-self-end whitespace-nowrap shrink-0 text-right sm:col-start-3">
        <time
          dateTime="2027-01-01"
          className="text-xs font-semibold tracking-[0.14em] text-gold tabular-nums sm:text-[13px]"
        >
          01.01.2027
        </time>
      </div>
    </header>
  );
}
