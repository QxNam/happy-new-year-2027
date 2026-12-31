import { useEffect, useRef } from "react";
import { MailOpen, X } from "lucide-react";
import type { WishCardData } from "../utils/wishes";

interface IncomingCardDialogProps {
  wish: WishCardData | null;
  onOpen: () => void;
  onDismiss: () => void;
}

export function IncomingCardDialog({ wish, onOpen, onDismiss }: IncomingCardDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (wish && !dialog.open) {
      dialog.showModal();
    } else if (!wish && dialog.open) {
      dialog.close();
    }
  }, [wish]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="incoming-card-title"
      onCancel={(e) => {
        e.preventDefault();
        onDismiss();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onDismiss();
      }}
      className="m-auto w-[min(460px,calc(100%-28px))] rounded-3xl border border-gold/50 bg-[#231522] p-7 text-center text-ivory shadow-[0_24px_80px_rgba(8,4,10,0.85)]"
    >
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Đóng thông báo thiệp"
        className="absolute top-3.5 right-3.5 grid h-10 w-10 place-items-center rounded-xl border border-gold/30 bg-[#352131] text-gold hover:bg-[#442b3f] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full border border-gold/45 bg-plum-soft text-gold">
        <MailOpen className="h-6 w-6" aria-hidden="true" />
      </div>

      <h2 id="incoming-card-title" className="m-0 font-display text-2xl font-semibold text-gold sm:text-3xl">
        Bạn có một lời chúc 2027
      </h2>

      {wish?.to && (
        <p className="mt-2.5 mb-0 text-sm font-medium text-ivory/90">Dành tặng {wish.to}</p>
      )}

      <p className="mt-2 mb-6 text-xs text-muted">
        Mở thiệp để đọc lời chúc và thưởng thức màn pháo hoa riêng.
      </p>

      <button
        type="button"
        onClick={onOpen}
        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-7 text-sm font-semibold text-[#2d1720] transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
      >
        <span>Mở lời chúc</span>
      </button>
    </dialog>
  );
}
