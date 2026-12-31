import { Volume2, VolumeX } from "lucide-react";
import type { PaceMode } from "../utils/fireworksEngine";
import type { MusicTrack } from "../utils/musicEngine";

interface FooterControlsProps {
  autoplay: boolean;
  pace: PaceMode;
  musicPlaying: boolean;
  musicTrack: MusicTrack;
  musicError: string;
  onAutoplayChange: (enabled: boolean) => void;
  onPaceChange: (pace: PaceMode) => void;
  onMusicToggle: () => void;
  onTrackChange: (track: MusicTrack) => void;
}

export function FooterControls({
  autoplay,
  pace,
  musicPlaying,
  musicTrack,
  musicError,
  onAutoplayChange,
  onPaceChange,
  onMusicToggle,
  onTrackChange,
}: FooterControlsProps) {
  return (
    <footer className="relative z-20 mx-[clamp(16px,4.4vw,72px)] flex flex-col items-center justify-between gap-2.5 border-t border-gold/25 py-3 text-xs text-muted md:min-h-[68px] md:flex-row md:py-2 md:text-[13px]">
      <div className="flex flex-col items-center gap-0.5 text-center md:flex-row md:gap-2.5 md:text-left">
        <p className="m-0">Chạm bầu trời để bắn pháo hoa, kéo thả để vẽ vệt sáng</p>
        <span className="hidden text-gold/50 md:inline" aria-hidden="true">
          ·
        </span>
        <span className="text-[11px] text-muted/80 md:text-xs">Tạo bởi qxnam</span>
      </div>

      <div className="relative flex flex-wrap items-center justify-center gap-2.5 md:gap-3">
        <label className="flex min-h-[40px] cursor-pointer items-center gap-2 select-none whitespace-nowrap">
          <input
            type="checkbox"
            checked={autoplay}
            onChange={(e) => onAutoplayChange(e.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="flex h-[20px] w-[36px] items-center rounded-full border border-gold/55 bg-[#2b1a29] p-0.5 transition-colors peer-checked:bg-gold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ivory"
          >
            <span
              className={`h-3.5 w-3.5 rounded-full transition-transform ${
                autoplay ? "translate-x-4 bg-[#4f2924]" : "translate-x-0 bg-gold"
              }`}
            />
          </span>
          <span className="text-ivory/90">Tự động</span>
        </label>

        <select
          aria-label="Chế độ pháo hoa tự động"
          value={pace}
          disabled={!autoplay}
          onChange={(e) => onPaceChange(e.target.value as PaceMode)}
          className="min-h-[40px] cursor-pointer rounded-lg border border-gold/35 bg-plum px-2.5 text-xs font-medium text-gold disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
        >
          <option value="party">Đại tiệc</option>
          <option value="gentle">Nhẹ nhàng</option>
        </select>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Chọn giai điệu nhạc nền"
            value={musicTrack}
            onChange={(e) => onTrackChange(e.target.value as MusicTrack)}
            className="min-h-[40px] cursor-pointer rounded-lg border border-gold/35 bg-plum px-2.5 text-xs font-medium text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
          >
            <option value="mua-xuan-dau-tien">Mùa xuân đầu tiên</option>
            <option value="festive">Xuân rộn ràng</option>
            <option value="lullaby">Êm dịu</option>
          </select>

          <button
            type="button"
            onClick={onMusicToggle}
            aria-pressed={musicPlaying}
            aria-label={musicPlaying ? "Tắt nhạc nền" : "Bật nhạc nền"}
            title={musicPlaying ? "Tắt nhạc nền" : "Bật nhạc nền"}
            className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory ${
              musicPlaying
                ? "border-gold bg-gold text-[#2d1720]"
                : "border-gold/40 bg-plum text-gold hover:bg-plum-soft"
            }`}
          >
            {musicPlaying ? (
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{musicPlaying ? "Đang phát" : "Bật nhạc"}</span>
          </button>
        </div>

        {musicError && (
          <p
            role="status"
            className="absolute right-0 bottom-full mb-2 whitespace-nowrap rounded-lg border border-gold/40 bg-plum px-3 py-1.5 text-xs text-gold"
          >
            {musicError}
          </p>
        )}
      </div>
    </footer>
  );
}
