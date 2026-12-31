import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Lock, Navigation, Sparkles, Unlock, X } from "lucide-react";
import { verifyPlazaPassword } from "../shared/partyTypes";

interface PartyModePickerModalProps {
  open: boolean;
  countdownText: string;
  plazaUnlocked: boolean;
  autoUnlocked?: boolean;
  initialPromptPassword?: boolean;
  onUnlockAndEnterPlaza: () => void;
  onSelectTraffic: () => void;
  onClose: () => void;
}

export function PartyModePickerModal({
  open,
  countdownText,
  plazaUnlocked,
  autoUnlocked = false,
  initialPromptPassword = false,
  onUnlockAndEnterPlaza,
  onSelectTraffic,
  onClose,
}: PartyModePickerModalProps) {
  const [promptingPassword, setPromptingPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    if (open) {
      setPromptingPassword(initialPromptPassword && !plazaUnlocked);
      setPasswordInput("");
      setPasswordError("");
      setShowPassword(false);
    }
  }, [open, initialPromptPassword, plazaUnlocked]);

  if (!open) return null;

  const handlePlazaClick = () => {
    if (plazaUnlocked) {
      onUnlockAndEnterPlaza();
      return;
    }
    setPasswordError("");
    setPromptingPassword(true);
  };

  const handlePasswordSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!passwordInput.trim()) {
      setPasswordError("Vui lòng nhập mật mã để vào Quảng trường giao thừa.");
      return;
    }
    if (!verifyPlazaPassword(passwordInput)) {
      setPasswordError("Mật mã chưa đúng. Chơi xong Đại lộ kẹt xe để nhận mật mã nhé!");
      return;
    }
    setPasswordError("");
    setPasswordInput("");
    onUnlockAndEnterPlaza();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chọn khu vực tham gia Countdown 2027"
      className="fixed inset-0 z-50 grid place-items-center bg-[#09040b]/84 p-4"
    >
      <div className="w-full max-w-[660px] rounded-3xl border border-gold/45 bg-[#1f101e] p-6 text-ivory shadow-[0_26px_80px_rgba(0,0,0,0.85)] sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="m-0 text-xs font-semibold tracking-[0.14em] text-gold tabular-nums">
              GIỜ VIỆT NAM (UTC+7) · {countdownText}
            </p>
            <h2 className="mt-1 mb-0 font-display text-2xl font-semibold text-ivory sm:text-3xl">
              {promptingPassword ? "Nhập mật mã Quảng trường" : "Bạn đang ở đâu đêm giao thừa?"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chọn chế độ"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-gold/30 bg-[#311d2f] text-gold hover:bg-[#41263e] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {promptingPassword ? (
          <div className="rounded-2xl border border-gold/35 bg-[#291628] p-5 sm:p-6">
            <div className="mb-4 flex items-start gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-gold/40 bg-gold/15 text-gold">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="m-0 text-sm font-semibold text-ivory">
                  Quảng trường giao thừa đang khóa cổng
                </p>
                <p className="mt-1 mb-0 text-xs leading-relaxed text-muted">
                  Vượt qua <strong className="text-gold">Đại lộ kẹt xe</strong> để nhận mật mã vào
                  Quảng trường, hoặc chờ <strong className="text-gold">30 giây cuối trước giao thừa</strong> để cổng tự động mở khóa!
                </p>
              </div>
            </div>

            <form onSubmit={handlePasswordSubmit} noValidate className="space-y-3">
              <label htmlFor="plaza-password-input" className="block text-xs font-semibold text-ivory/90">
                Mật mã vào Quảng trường
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="plaza-password-input"
                  type={showPassword ? "text" : "password"}
                  autoFocus
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (passwordError) setPasswordError("");
                  }}
                  placeholder="Nhập mật mã…"
                  autoComplete="off"
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-gold/35 bg-[#150c16] px-3.5 text-sm text-ivory placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-gold"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ẩn mật mã" : "Hiện mật mã"}
                  className="grid h-[44px] w-[44px] shrink-0 place-items-center rounded-xl border border-gold/30 bg-[#1e101f] text-gold hover:bg-[#311d2f] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              {passwordError && (
                <p
                  role="alert"
                  className="m-0 rounded-lg border border-rose-300/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200"
                >
                  {passwordError}
                </p>
              )}

              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setPromptingPassword(false);
                    setPasswordError("");
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-gold/35 bg-[#1e101f] px-4 text-xs font-medium text-ivory/90 hover:bg-[#311d2f] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quay lại</span>
                </button>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={onSelectTraffic}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#ffe3ab]/55 bg-[#331a2b] px-4 text-xs font-semibold text-[#ffe3ab] hover:bg-[#432339] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
                  >
                    <Navigation className="h-3.5 w-3.5 rotate-45" aria-hidden="true" />
                    <span>Chơi Đại lộ kẹt xe</span>
                  </button>

                  <button
                    type="submit"
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-5 text-xs font-semibold text-[#2d1720] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
                  >
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mở cửa Quảng trường</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={handlePlazaClick}
              className="group flex flex-col items-start justify-between gap-4 rounded-2xl border border-gold/35 bg-[#291628] p-5 text-left transition-colors hover:border-gold hover:bg-[#361e34] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="grid h-11 w-11 place-items-center rounded-xl border border-gold/40 bg-gold/15 text-gold">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                      plazaUnlocked
                        ? "border-emerald-400/45 bg-emerald-950/60 text-emerald-200"
                        : "border-gold/35 bg-[#1e101f] text-gold"
                    }`}
                  >
                    {plazaUnlocked ? (
                      <>
                        <Unlock className="h-3 w-3" aria-hidden="true" />
                        {autoUnlocked ? "Mở tự động · Sắp 00:00" : "Đã mở khóa"}
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Cần mật mã · Tự mở 30s cuối
                      </>
                    )}
                  </span>
                </div>
                <p className="m-0 text-[11px] font-semibold tracking-[0.1em] text-gold">
                  ĐÃ ĐẾN ĐIỂM HẸN
                </p>
                <h3 className="mt-1 mb-1.5 font-display text-xl font-semibold text-ivory">
                  Quảng trường giao thừa
                </h3>
                <p className="m-0 text-xs leading-relaxed text-muted">
                  Chạy nhảy bên Hồ Gươm, uống cà phê robot MISA, đếm ngược 10s cuối và ngắm pháo hoa cùng lời chúc bay trời trong 10 phút!
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold">
                {plazaUnlocked
                  ? autoUnlocked
                    ? "Vào quảng trường ngay"
                    : "Vào quảng trường"
                  : "Nhập mật mã để vào"}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={onSelectTraffic}
              className="group flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#ffe3ab]/55 bg-[#331a2b] p-5 text-left transition-colors hover:border-gold hover:bg-[#432339] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
            >
              <div>
                <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-[#ffe3ab]/50 bg-[#f4b965]/20 text-gold">
                  <Navigation className="h-5 w-5 rotate-45" aria-hidden="true" />
                </div>
                <p className="m-0 text-[11px] font-semibold tracking-[0.1em] text-[#ffd18b]">
                  KẸTDOWN 2027 · NHẬN MẬT MÃ
                </p>
                <h3 className="mt-1 mb-1.5 font-display text-xl font-semibold text-ivory">
                  Đại lộ kẹt xe
                </h3>
                <p className="m-0 text-xs leading-relaxed text-muted">
                  Chọn xe máy, ô tô, xe đạp hoặc đi bộ. Vượt tắc đường tới đích để nhận mật mã vào Quảng trường!
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#ffe3ab]">
                Xuất phát ngay
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
