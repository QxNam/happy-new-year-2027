import { useEffect, useRef, useState } from "react";
import { Check, Share2, Shuffle, Sparkles, X } from "lucide-react";
import {
  buildShareUrl,
  getSuggestedWishes,
  MAX_RECIPIENT_LENGTH,
  MAX_WISH_LENGTH,
  TONE_OPTIONS,
  validateWishInput,
  type SceneId,
  type WishCardData,
  type WishTone,
} from "../utils/wishes";

interface WishComposerDialogProps {
  open: boolean;
  scene: SceneId;
  initialRecipient: string;
  initialTone: WishTone;
  onClose: () => void;
  onRecipientChange: (name: string) => void;
  onToneChange: (tone: WishTone) => void;
  onLaunchWish: (wish: WishCardData) => void;
}

export function WishComposerDialog({
  open,
  scene,
  initialRecipient,
  initialTone,
  onClose,
  onRecipientChange,
  onToneChange,
  onLaunchWish,
}: WishComposerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [aiStatus, setAiStatus] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [shareStatus, setShareStatus] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setError("");
      setShareUrl("");
      setShareStatus("");
      setCopied(false);
      setAiStatus("");
      setSuggestions(getSuggestedWishes(initialTone, initialRecipient, 3));
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialRecipient, initialTone]);

  const clearShare = () => {
    setShareUrl("");
    setShareStatus("");
    setCopied(false);
  };

  const handleLoadLocalSuggestions = () => {
    setAiStatus("Đã làm mới gợi ý lời chúc.");
    setSuggestions(getSuggestedWishes(initialTone, initialRecipient, 3));
  };

  const handleGenerateAi = async () => {
    const targetTo = initialRecipient.trim();
    const targetTone = initialTone;
    setAiLoading(true);
    setAiStatus("Đang tạo lời chúc riêng…");

    try {
      const response = await fetch("/api/wishes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: targetTo, tone: targetTone }),
        signal: AbortSignal.timeout(20000),
      });
      const payload = (await response.json()) as { suggestions?: string[]; error?: string };
      if (!response.ok || !Array.isArray(payload.suggestions) || payload.suggestions.length === 0) {
        setAiStatus(payload.error || "Không thể tạo gợi ý AI lúc này.");
        return;
      }
      setSuggestions(payload.suggestions);
      setAiStatus("Chọn một gợi ý để điền vào thiệp.");
    } catch {
      setAiStatus("Chưa kết nối được dịch vụ gợi ý AI. Bạn có thể chọn các lời chúc mẫu bên dưới.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateWishInput(message, initialRecipient);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    onLaunchWish({
      message: message.trim(),
      to: initialRecipient.trim(),
      tone: initialTone,
      scene,
    });
  };

  const handleShare = async () => {
    const validationError = validateWishInput(message, initialRecipient);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    const link = buildShareUrl(window.location.href, {
      message: message.trim(),
      to: initialRecipient.trim(),
      tone: initialTone,
      scene,
    });
    setShareUrl(link);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setShareStatus("Đã sao chép liên kết thiệp chúc mừng.");
    } catch {
      setCopied(false);
      setShareStatus("Sao chép liên kết bên dưới để gửi cho người nhận.");
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="wish-composer-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-28px)] w-[min(560px,calc(100%-28px))] overflow-y-auto rounded-3xl border border-gold/45 bg-[#231522] p-5 text-ivory shadow-[0_24px_80px_rgba(8,4,10,0.85)] sm:p-7"
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 id="wish-composer-title" className="m-0 font-display text-2xl font-semibold text-gold sm:text-3xl">
            Viết &amp; gửi thiệp 2027
          </h2>
          <p className="mt-1 mb-0 text-xs text-muted sm:text-sm">
            Nhập tên người nhận, viết lời chúc hoặc chọn một câu gợi ý rồi bắn lên bầu trời.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại lời chúc"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-gold/35 bg-[#352131] text-gold transition-colors hover:bg-[#442b3f] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[3fr_2fr]">
          <label className="block text-sm font-medium text-ivory/90">
            Người nhận
            <input
              type="text"
              maxLength={MAX_RECIPIENT_LENGTH}
              value={initialRecipient}
              onChange={(e) => {
                onRecipientChange(e.target.value);
                clearShare();
              }}
              placeholder="Tên người nhận (tùy chọn)"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold/35 bg-[#170f19] px-3 text-sm font-normal text-ivory placeholder:text-muted/55 focus-visible:outline-2 focus-visible:outline-gold"
            />
          </label>

          <label className="block text-sm font-medium text-ivory/90">
            Phong cách
            <select
              value={initialTone}
              onChange={(e) => {
                const nextTone = e.target.value as WishTone;
                onToneChange(nextTone);
                setSuggestions(getSuggestedWishes(nextTone, initialRecipient, 3));
                clearShare();
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold/35 bg-[#170f19] px-3 text-sm font-normal text-ivory focus-visible:outline-2 focus-visible:outline-gold"
            >
              {TONE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-sm font-medium text-ivory/90">
          <span className="flex items-baseline justify-between gap-2">
            <span>Lời chúc của bạn</span>
            <span className="text-xs font-normal text-muted tabular-nums">
              {message.length}/{MAX_WISH_LENGTH}
            </span>
          </span>
          <textarea
            rows={3}
            maxLength={MAX_WISH_LENGTH}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (error) setError("");
              clearShare();
            }}
            placeholder="Chúc một năm mới bình an, rực rỡ và tràn đầy niềm vui…"
            className="mt-1.5 w-full resize-y rounded-xl border border-gold/35 bg-[#170f19] p-3 text-sm font-normal leading-relaxed text-ivory placeholder:text-muted/55 focus-visible:outline-2 focus-visible:outline-gold"
          />
        </label>

        {error && (
          <p role="alert" className="m-0 rounded-lg border border-rose-300/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadLocalSuggestions}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gold/35 bg-[#352131] px-3 text-xs font-semibold text-gold transition-colors hover:bg-[#442b3f] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Gợi ý mẫu</span>
          </button>

          <button
            type="button"
            disabled={aiLoading}
            onClick={handleGenerateAi}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gold/35 bg-[#352131] px-3 text-xs font-semibold text-gold transition-colors hover:bg-[#442b3f] disabled:cursor-wait disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{aiLoading ? "Đang tạo…" : "AI viết giúp"}</span>
          </button>
        </div>

        {aiStatus && (
          <p role="status" className="m-0 text-xs text-muted">
            {aiStatus}
          </p>
        )}

        {suggestions.length > 0 && (
          <div className="grid gap-1.5" aria-label="Danh sách gợi ý lời chúc">
            {suggestions.map((item, idx) => (
              <button
                key={`${idx}-${item.slice(0, 16)}`}
                type="button"
                onClick={() => {
                  setMessage(item.slice(0, MAX_WISH_LENGTH));
                  setError("");
                  clearShare();
                }}
                className="min-h-[44px] rounded-xl border border-gold/25 bg-[#311e2f] px-3.5 py-2 text-left text-xs leading-relaxed text-ivory/95 transition-colors hover:border-gold/50 hover:bg-[#3d253a] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
              >
                {item}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="submit"
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-5 text-sm font-semibold text-[#2d1720] transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Gửi lên trời</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-gold/45 bg-[#2a1827] px-5 text-sm font-semibold text-gold transition-colors hover:bg-[#3a2136] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Đã sao chép</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Tạo liên kết thiệp</span>
              </>
            )}
          </button>
        </div>

        {shareStatus && (
          <div role="status" className="space-y-1.5 pt-1">
            <p className="m-0 text-xs text-muted">{shareStatus}</p>
            {shareUrl && (
              <input
                type="url"
                readOnly
                value={shareUrl}
                aria-label="Liên kết thiệp chúc mừng 2027"
                onFocus={(e) => e.currentTarget.select()}
                className="min-h-[40px] w-full rounded-lg border border-gold/35 bg-[#170f19] px-3 text-xs text-ivory focus-visible:outline-2 focus-visible:outline-ivory"
              />
            )}
          </div>
        )}
      </form>
    </dialog>
  );
}
