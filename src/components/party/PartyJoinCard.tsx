import { useState } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import {
  AVATAR_ACCESSORIES,
  AVATAR_COLORS,
  MAX_NAME_LENGTH,
  MAX_ROOM_LENGTH,
  sanitizeRoomId,
} from "../../shared/partyTypes";
import type { AvatarAccessoryId, AvatarColorId } from "../../shared/partyTypes";

export interface PartyJoinProfile {
  name: string;
  color: AvatarColorId;
  accessory: AvatarAccessoryId;
  roomId: string;
}

interface PartyJoinCardProps {
  initialRoomId: string;
  initialName: string;
  connecting: boolean;
  error: string;
  onJoin: (profile: PartyJoinProfile) => void;
  onBack: () => void;
}

export function PartyJoinCard({
  initialRoomId,
  initialName,
  connecting,
  error,
  onJoin,
  onBack,
}: PartyJoinCardProps) {
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState<AvatarColorId>("gold");
  const [accessory, setAccessory] = useState<AvatarAccessoryId>("non-la");
  const [roomId, setRoomId] = useState(initialRoomId);
  const [validationError, setValidationError] = useState("");

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setValidationError("Hãy nhập tên nhân vật của bạn trước khi vào đại tiệc.");
      return;
    }
    setValidationError("");
    onJoin({
      name: cleanName.slice(0, MAX_NAME_LENGTH),
      color,
      accessory,
      roomId: sanitizeRoomId(roomId),
    });
  };

  return (
    <div className="relative z-20 mx-auto w-full max-w-[490px] rounded-3xl border border-gold/45 bg-[#20111f]/95 p-6 text-ivory shadow-[0_24px_80px_rgba(8,4,10,0.82)] sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="m-0 text-xs font-medium tracking-[0.14em] text-gold">Countdown Party</p>
          <h2 className="mt-1 mb-0 font-display text-2xl font-semibold text-ivory sm:text-3xl">
            Đại tiệc pháo hoa
          </h2>
          <p className="mt-1.5 mb-0 text-xs leading-relaxed text-muted sm:text-sm">
            Chọn nhân vật đại diện để cùng mọi người đi dạo, trò chuyện, nhảy múa và gom pháo hoa trước giao thừa.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          aria-label="Quay về trang chúc mừng"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-gold/35 bg-[#311d2f] text-gold hover:bg-[#40263d] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[3fr_2fr]">
          <label className="block text-xs font-semibold text-ivory/90 sm:text-sm">
            Tên nhân vật
            <input
              type="text"
              maxLength={MAX_NAME_LENGTH}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (validationError) setValidationError("");
              }}
              placeholder="Ví dụ: Lan Anh"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold/35 bg-[#150c16] px-3.5 text-sm font-normal text-ivory placeholder:text-muted/55 focus-visible:outline-2 focus-visible:outline-gold"
            />
          </label>

          <label className="block text-xs font-semibold text-ivory/90 sm:text-sm">
            Mã phòng
            <input
              type="text"
              maxLength={MAX_ROOM_LENGTH}
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="giao-thua-2027"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-gold/35 bg-[#150c16] px-3.5 text-sm font-normal text-ivory placeholder:text-muted/55 focus-visible:outline-2 focus-visible:outline-gold"
            />
          </label>
        </div>

        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-2 text-xs font-semibold text-ivory/90 sm:text-sm">Màu trang phục</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {AVATAR_COLORS.map((item) => {
              const active = color === item.id;
              const shortLabel =
                item.id === "teal"
                  ? "Ngọc"
                  : item.id === "ice"
                    ? "Băng"
                    : item.label.split(" ")[0];
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  aria-pressed={active}
                  onClick={() => setColor(item.id)}
                  className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
                    active
                      ? "border-gold bg-[#3a2337] text-gold"
                      : "border-gold/25 bg-[#170f19] text-muted hover:border-gold/45"
                  }`}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-white/30"
                    style={{ backgroundColor: item.hex }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{shortLabel}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-2 text-xs font-semibold text-ivory/90 sm:text-sm">Phụ kiện</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {AVATAR_ACCESSORIES.map((acc) => {
              const active = accessory === acc.id;
              const shortAcc =
                acc.id === "star-band"
                  ? "Băng sao"
                  : acc.id === "scarf"
                    ? "Khăn"
                    : acc.id === "lantern"
                      ? "Đèn lồng"
                      : acc.label;
              return (
                <button
                  key={acc.id}
                  type="button"
                  aria-label={acc.label}
                  aria-pressed={active}
                  onClick={() => setAccessory(acc.id)}
                  className={`min-h-[40px] whitespace-nowrap rounded-xl border px-2 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
                    active
                      ? "border-gold bg-gold text-[#2d1720]"
                      : "border-gold/30 bg-[#170f19] text-ivory/90 hover:border-gold/50"
                  }`}
                >
                  {shortAcc}
                </button>
              );
            })}
          </div>
        </fieldset>

        {(validationError || error) && (
          <p role="alert" className="m-0 rounded-lg border border-rose-300/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
            {validationError || error}
          </p>
        )}

        <button
          type="submit"
          disabled={connecting}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-6 text-sm font-semibold text-[#2d1720] shadow-[0_8px_28px_rgba(255,173,92,0.3)] transition-transform hover:-translate-y-0.5 disabled:opacity-65 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory"
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{connecting ? "Đang kết nối phòng…" : "Vào đại tiệc"}</span>
        </button>
      </form>
    </div>
  );
}
