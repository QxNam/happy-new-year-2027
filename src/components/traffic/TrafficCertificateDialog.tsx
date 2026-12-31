import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, X } from "lucide-react";
import { getVehicleMeta, TRAFFIC_TITLES } from "../../shared/trafficTypes";
import type { TitleId, VehicleId } from "../../shared/trafficTypes";

interface TrafficCertificateDialogProps {
  open: boolean;
  playerName: string;
  titleId: TitleId;
  vehicle: VehicleId;
  distanceMeters: number;
  luckyCollected: number;
  hornsCount: number;
  onClose: () => void;
}

export function TrafficCertificateDialog({
  open,
  playerName,
  titleId,
  vehicle,
  distanceMeters,
  luckyCollected,
  hornsCount,
  onClose,
}: TrafficCertificateDialogProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  const title = TRAFFIC_TITLES[titleId];
  const vehicleMeta = getVehicleMeta(vehicle);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 1080;
    const h = 640;
    canvas.width = w;
    canvas.height = h;

    // Rich night gradient background
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#1c0e1e");
    bg.addColorStop(0.5, "#2d1629");
    bg.addColorStop(1, "#120914");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle festive radial glow
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.25, 20, w * 0.5, h * 0.25, 420);
    glow.addColorStop(0, "rgba(255, 214, 130, 0.24)");
    glow.addColorStop(1, "rgba(255, 214, 130, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Double golden border frame
    ctx.strokeStyle = "#ffda9a";
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    ctx.strokeStyle = "rgba(255, 218, 154, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, w - 84, h - 84);

    // Corner sparkles
    ctx.fillStyle = "#ffe6b3";
    const corners = [
      [56, 56],
      [w - 56, 56],
      [56, h - 56],
      [w - 56, h - 56],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Header
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffda9a";
    ctx.font = "600 20px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.fillText("CHỨNG NHẬN KẸTDOWN 2027", w / 2, 118);

    ctx.fillStyle = "#e4cbbf";
    ctx.font = "400 18px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.fillText("Đường có thể tắc, nhưng năm mới vẫn đến.", w / 2, 154);

    // Player name
    ctx.fillStyle = "#fff3e5";
    ctx.font = "700 62px 'Playfair Display', Georgia, serif";
    ctx.fillText(playerName || "Khách xuân", w / 2, 248, w - 160);

    // Title badge
    ctx.fillStyle = "rgba(244, 185, 101, 0.18)";
    ctx.strokeStyle = "#ffda9a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(w / 2 - 250, 282, 500, 74, 37);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffe6b3";
    ctx.font = "700 32px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.fillText(title.label, w / 2, 330);

    // Quote
    ctx.fillStyle = "#f5e2d8";
    ctx.font = "italic 24px 'Playfair Display', Georgia, serif";
    ctx.fillText(`“${title.quote}”`, w / 2, 412, w - 180);

    // Stats strip
    const stats = [
      { label: "Phương tiện", value: vehicleMeta.label },
      { label: "Đã di chuyển", value: `${Math.round(distanceMeters)}m` },
      { label: "Vật phẩm", value: String(luckyCollected) },
      { label: "Bấm còi", value: `${hornsCount} lần` },
    ];
    const startX = 160;
    const stepX = (w - 320) / (stats.length - 1);
    stats.forEach((s, idx) => {
      const sx = startX + idx * stepX;
      ctx.fillStyle = "#e4cbbf";
      ctx.font = "500 16px 'Be Vietnam Pro', system-ui, sans-serif";
      ctx.fillText(s.label, sx, 488);
      ctx.fillStyle = "#ffda9a";
      ctx.font = "700 28px 'Be Vietnam Pro', system-ui, sans-serif";
      ctx.fillText(s.value, sx, 524);
    });

    // Footer timestamp
    ctx.fillStyle = "rgba(228, 203, 191, 0.72)";
    ctx.font = "500 15px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.fillText("Đại lộ kẹt xe · Đêm Giao Thừa Hà Nội · 01.01.2027 (UTC+7)", w / 2, 582);
  }, [open, playerName, title, vehicleMeta.label, distanceMeters, luckyCollected, hornsCount]);

  if (!open) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `chung-nhan-ketdown-2027-${titleId}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopyCaption = async () => {
    const caption = `CHỨNG NHẬN KẸTDOWN 2027\nNgười chơi: ${playerName}\nDanh hiệu: ${title.label}\n“${title.quote}”`;
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chứng nhận KẸTDOWN 2027"
      className="fixed inset-0 z-50 grid place-items-center bg-[#09040b]/84 p-4"
    >
      <div className="w-full max-w-[680px] rounded-3xl border border-gold/45 bg-[#20111f] p-5 text-ivory shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="m-0 font-display text-xl font-semibold text-gold sm:text-2xl">
            Chứng nhận KẸTDOWN 2027
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chứng nhận"
            className="grid h-9 w-9 place-items-center rounded-xl border border-gold/30 bg-[#311d2f] text-gold hover:bg-[#41263e] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-gold/30 bg-[#120914]">
          <canvas
            ref={canvasRef}
            className="block h-auto w-full"
            aria-label={`Thẻ chứng nhận danh hiệu ${title.label} cho ${playerName}`}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCopyCaption}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-gold/40 bg-[#2d182b] px-4 text-xs font-semibold text-gold hover:bg-[#3d213a] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            <span>{copied ? "Đã sao chép caption" : "Sao chép caption"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#ffe3ab] bg-gradient-to-br from-[#ffe5b4] to-[#f4b965] px-5 text-xs font-semibold text-[#2d1720] cursor-pointer focus-visible:outline-2 focus-visible:outline-ivory"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Tải ảnh chứng nhận</span>
          </button>
        </div>
      </div>
    </div>
  );
}
