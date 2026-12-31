import { EyeOff } from "lucide-react";
import type { SceneId } from "../utils/wishes";

interface HeaderBarProps {
  scene: SceneId;
  onSceneChange: (scene: SceneId) => void;
  onHideUi: () => void;
  isNewYearReached: boolean;
}

function HorseHeadIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M9.5 6.2 10.8 3l1.8 2.4c2.1.6 4.4 2.7 6.7 5.7.7.9.5 2.2-.5 2.8l-1.3.7c-1 .5-2.2.1-2.8-.8l-1-1.3c-.6 1.7-.2 3.9 1.1 7H6.5c-.5-3.2-.3-7.1 1.3-10.5.5-1.1 1.1-2 1.7-2.8Z" />
      <path d="M7.8 8.2C6 10.2 5 12.8 4.8 16" />
      <circle cx="13.7" cy="8.7" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12.3" r="0.55" fill="currentColor" stroke="none" />
    </svg>
  );
}

function GoatHeadIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M9.5 7.5C8.5 4.2 6.2 3 4.2 3.8c1.3 1.2 2.6 2.6 3.6 4.6" />
      <path d="M14.5 7.5C15.5 4.2 17.8 3 19.8 3.8c-1.3 1.2-2.6 2.6-3.6 4.6" />
      <path d="M7.7 9.5c-2.1-.3-3.5.7-3.7 1.9 1.2.4 2.5.2 3.8-.2" />
      <path d="M16.3 9.5c2.1-.3 3.5.7 3.7 1.9-1.2.4-2.5.2-3.8-.2" />
      <path d="M8 8.5c1.5-.9 6.5-.9 8 0 .5 2-.2 5.3-1.8 8-.9 1.3-1.6 1.7-2.2 1.7s-1.3-.4-2.2-1.7c-1.6-2.7-2.3-6-1.8-8Z" />
      <path d="M10.4 17.8 12 21.2l1.6-3.4" />
      <path d="M11 15.6 12 16.5l1-.9" />
      <circle cx="9.9" cy="11.6" r="0.7" fill="currentColor" stroke="none" />
      <circle cx="14.1" cy="11.6" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function HeaderBar({
  scene,
  onSceneChange,
  onHideUi,
  isNewYearReached,
}: HeaderBarProps) {
  return (
    <header className="relative z-20 mx-[clamp(16px,4.4vw,72px)] grid min-h-[72px] grid-cols-[1fr_auto] items-center gap-3 border-b border-gold/25 py-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:py-0">
      <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-gold/45 text-gold"
          title={isNewYearReached ? "Năm mới Đinh Mùi 2027" : "Năm Bính Ngọ 2026"}
          aria-hidden="true"
        >
          {isNewYearReached ? (
            <GoatHeadIcon className="h-[19px] w-[19px]" />
          ) : (
            <HorseHeadIcon className="h-[19px] w-[19px]" />
          )}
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
      </div>

      <div className="col-start-2 row-start-1 flex items-center justify-end gap-3 justify-self-end whitespace-nowrap shrink-0 text-right sm:col-start-3">
        <time
          dateTime="2027-01-01"
          className="hidden text-xs font-semibold tracking-[0.14em] text-gold tabular-nums lg:inline sm:text-[13px]"
        >
          01.01.2027
        </time>
        <button
          type="button"
          onClick={onHideUi}
          aria-label="Ẩn giao diện để xem hình ảnh"
          title="Ẩn giao diện để xem hình ảnh"
          className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border border-gold/35 bg-plum/90 px-3 text-xs font-medium text-gold transition-colors hover:border-gold/65 hover:bg-plum-soft hover:text-ivory cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory sm:min-h-[36px] sm:px-3.5 sm:text-[13px]"
        >
          <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Xem ảnh</span>
        </button>
      </div>
    </header>
  );
}
