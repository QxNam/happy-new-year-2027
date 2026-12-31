import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Share2, Shuffle, Sparkles } from "lucide-react";
import { buildShareUrl, formatWishGreeting, TONE_OPTIONS, type WishCardData } from "../utils/wishes";

interface WishRevealCardProps {
  wish: WishCardData;
  onShuffle: () => void;
  onReplayFireworks: () => void;
  onClose: () => void;
}

export function WishRevealCard({
  wish,
  onShuffle,
  onReplayFireworks,
  onClose,
}: WishRevealCardProps) {
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "fallback">("idle");
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => {
    titleRef.current?.focus();
    setCopyState("idle");
    setShareUrl("");
  }, [wish.message, wish.to]);

  const greetingLine = formatWishGreeting(wish.to, wish.tone);
  const toneLabel = TONE_OPTIONS.find((t) => t.value === wish.tone)?.label ?? "Ấm áp";
  const sceneLabel = wish.scene === "hanoi" ? "Hà Nội" : "Sài Gòn";

  const handleCopyLink = async () => {
    const link = buildShareUrl(window.location.href, wish);
    setShareUrl(link);
    try {
      await navigator.clipboard.writeText(link);
      setCopyState("copied");
    } catch {
      setCopyState("fallback");
    }
  };

  return (
    <section
      aria-labelledby="wish-reveal-title"
      data-testid="wish-reveal-card"
      className="animate-wish-appear relative z-10 w-full max-w-[650px] rounded-3xl border border-gold/45 bg-[#211222]/94 p-6 text-center shadow-[0_18px_70px_rgba(10,5,12,0.78)] sm:p-9"
    >
      <p className="m-0 text-xs font-medium tracking-[0.14em] text-muted">
        {toneLabel}
        <span className="mx-2 text-gold/50" aria-hidden="true">
          ·
        </span>
        {sceneLabel}
        <span className="mx-2 text-gold/50" aria-hidden="true">
          ·
        </span>
        2027
      </p>

      <h2
        id="wish-reveal-title"
        ref={titleRef}
        tabIndex={-1}
        className="mt-2 mb-0 font-display text-3xl font-semibold text-gold outline-none sm:text-4xl"
      >
        Chúc mừng năm mới 2027
      </h2>

      {greetingLine && (
        <p className="mt-3 mb-0 text-sm font-semibold text-ivory/90 sm:text-base">{greetingLine}</p>
      )}

      <blockquote className="my-5 text-balance whitespace-pre-wrap break-words font-display text-xl leading-relaxed text-ivory sm:text-2xl">
        “{wish.message}”
      </blockquote>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        <button
          type="button"
          onClick={onShuffle}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-5 text-sm font-semibold text-[#2d1720] transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
        >
          <Shuffle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Đổi lời chúc khác</span>
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-gold/45 bg-[#2d192a] px-4 text-sm font-medium text-gold transition-colors hover:bg-[#3a2136] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
        >
          {copyState === "copied" ? (
            <>
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Đã sao chép</span>
            </>
          ) : (
            <>
              <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Gửi thiệp</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onReplayFireworks}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-gold/35 bg-[#251523] px-4 text-sm font-medium text-ivory/90 transition-colors hover:bg-[#351f31] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
          <span>Bắn lại</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-transparent px-3.5 text-sm font-medium text-muted transition-colors hover:text-ivory cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại</span>
        </button>
      </div>

      {copyState !== "idle" && (
        <div className="mt-4 text-left" role="status">
          <p className="mb-1.5 text-xs text-muted">
            {copyState === "copied"
              ? "Đã sao chép liên kết thiệp. Hãy gửi cho người bạn muốn chúc."
              : "Sao chép liên kết bên dưới để gửi thiệp:"}
          </p>
          <input
            type="url"
            readOnly
            aria-label="Liên kết thiệp chúc mừng"
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-[40px] w-full rounded-lg border border-gold/35 bg-[#170f19] px-3 text-xs text-ivory focus-visible:outline-2 focus-visible:outline-ivory"
          />
        </div>
      )}
    </section>
  );
}
