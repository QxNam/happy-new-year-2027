import { useState } from "react";
import { ArrowLeft, Bike, Car, Footprints, Navigation, ShieldAlert } from "lucide-react";
import {
  AVATAR_ACCESSORIES,
  AVATAR_COLORS,
  MAX_NAME_LENGTH,
  MAX_ROOM_LENGTH,
  sanitizeRoomId,
} from "../../shared/partyTypes";
import type { AvatarAccessoryId, AvatarColorId } from "../../shared/partyTypes";
import { VEHICLE_LIST, type VehicleId } from "../../shared/trafficTypes";

export interface TrafficJoinProfile {
  name: string;
  color: AvatarColorId;
  accessory: AvatarAccessoryId;
  roomId: string;
  vehicle: VehicleId;
}

interface TrafficJoinCardProps {
  initialProfile: TrafficJoinProfile;
  connecting: boolean;
  error: string;
  onJoin: (profile: TrafficJoinProfile) => void;
  onBack: () => void;
}

function VehicleIcon({ id }: { id: VehicleId }) {
  if (id === "car") return <Car className="h-4 w-4 shrink-0" aria-hidden="true" />;
  if (id === "bicycle") return <Bike className="h-4 w-4 shrink-0" aria-hidden="true" />;
  if (id === "foot") return <Footprints className="h-4 w-4 shrink-0" aria-hidden="true" />;
  return <Navigation className="h-4 w-4 shrink-0 rotate-45" aria-hidden="true" />;
}

export function TrafficJoinCard({
  initialProfile,
  connecting,
  error,
  onJoin,
  onBack,
}: TrafficJoinCardProps) {
  const [name, setName] = useState(initialProfile.name);
  const [color, setColor] = useState<AvatarColorId>(initialProfile.color);
  const [accessory, setAccessory] = useState<AvatarAccessoryId>(initialProfile.accessory);
  const [roomId, setRoomId] = useState(initialProfile.roomId);
  const [vehicle, setVehicle] = useState<VehicleId>(initialProfile.vehicle);
  const [validationError, setValidationError] = useState("");

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setValidationError("Hãy nhập tên nhân vật trước khi hòa vào dòng xe.");
      return;
    }
    setValidationError("");
    onJoin({
      name: cleanName.slice(0, MAX_NAME_LENGTH),
      color,
      accessory,
      roomId: sanitizeRoomId(roomId),
      vehicle,
    });
  };

  return (
    <div className="relative z-20 mx-auto w-full max-w-[540px] rounded-3xl border border-gold/45 bg-[#20111f]/95 p-6 text-ivory shadow-[0_24px_80px_rgba(8,4,10,0.85)] sm:p-7">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="m-0 text-xs font-semibold tracking-[0.14em] text-gold">
            KẸTDOWN 2027 · ĐƯỜNG PHỐ HÀ NỘI
          </p>
          <h2 className="mt-1 mb-0 font-display text-2xl font-semibold text-ivory sm:text-3xl">
            Đại lộ kẹt xe
          </h2>
          <p className="mt-1 mb-0 text-xs leading-relaxed text-muted sm:text-sm">
            Đường có thể tắc, nhưng năm mới vẫn đến. Vượt kẹt xe đến Quảng trường trước 00:00!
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
              placeholder="Ví dụ: Minh Anh"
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

        <div role="group" aria-labelledby="vehicle-group-label">
          <p id="vehicle-group-label" className="m-0 mb-2 text-xs font-semibold text-ivory/90 sm:text-sm">
            Chọn phương tiện
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {VEHICLE_LIST.map((item) => {
              const active = vehicle === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setVehicle(item.id)}
                  className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
                    active
                      ? "border-gold bg-[#3d2439] text-gold"
                      : "border-gold/25 bg-[#170f19] text-ivory/85 hover:border-gold/45"
                  }`}
                >
                  <VehicleIcon id={item.id} />
                  <span className="text-xs font-semibold">{item.label}</span>
                  <span className="text-[10px] leading-tight text-muted">{item.tagline}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div role="group" aria-labelledby="color-group-label">
          <p id="color-group-label" className="m-0 mb-2 text-xs font-semibold text-ivory/90 sm:text-sm">
            Màu trang phục / xe
          </p>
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
                  className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
                    active
                      ? "border-gold bg-[#3a2337] text-gold"
                      : "border-gold/25 bg-[#170f19] text-muted hover:border-gold/45"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/30"
                    style={{ backgroundColor: item.hex }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div role="group" aria-labelledby="accessory-group-label">
          <p id="accessory-group-label" className="m-0 mb-2 text-xs font-semibold text-ivory/90 sm:text-sm">
            Phụ kiện
          </p>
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
                  className={`min-h-[38px] whitespace-nowrap rounded-xl border px-2 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory ${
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
        </div>

        <p className="m-0 flex items-center gap-2 rounded-xl border border-gold/20 bg-[#180e1a] px-3 py-2 text-[11px] text-muted">
          <ShieldAlert className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
          <span>Chỉ tham gia khi không đang điều khiển phương tiện ngoài đời thực.</span>
        </p>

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
          <Navigation className="h-4 w-4 shrink-0 rotate-45" aria-hidden="true" />
          <span>{connecting ? "Đang hòa vào dòng xe…" : "Xuất phát ngay"}</span>
        </button>
      </form>
    </div>
  );
}
