export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  reached: boolean;
}

export type CountdownPhase =
  | "normal"
  | "final_5m"
  | "final_60s"
  | "final_10s"
  | "midnight_reached";

export const NEW_YEAR_2027_UTC_MS = Date.UTC(2026, 11, 31, 17, 0, 0); // 2027-01-01 00:00:00 GMT+7 (Asia/Ho_Chi_Minh)
export const PLAZA_AUTO_UNLOCK_MS = 30_000;
export const MIDNIGHT_CELEBRATION_DURATION_MS = 10 * 60_000; // 10 minutes of fireworks & sky-flying wishes

export function getCountdownParts(nowMs: number, targetMs = NEW_YEAR_2027_UTC_MS): CountdownParts {
  const diff = targetMs - nowMs;

  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, reached: true };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds, reached: false };
}

export function getCountdownPhase(nowMs: number, targetMs = NEW_YEAR_2027_UTC_MS): CountdownPhase {
  const diff = targetMs - nowMs;
  if (diff <= 0) return "midnight_reached";
  if (diff <= 10_000) return "final_10s";
  if (diff <= 60_000) return "final_60s";
  if (diff <= 5 * 60_000) return "final_5m";
  return "normal";
}

export function isPlazaAutoUnlocked(nowMs: number, targetMs = NEW_YEAR_2027_UTC_MS): boolean {
  return targetMs - nowMs <= PLAZA_AUTO_UNLOCK_MS;
}

export function getMidnightCelebrationRemainingMs(
  nowMs: number,
  targetMs = NEW_YEAR_2027_UTC_MS
): number {
  const elapsed = nowMs - targetMs;
  if (elapsed < 0) return 0;
  return Math.max(0, MIDNIGHT_CELEBRATION_DURATION_MS - elapsed);
}

export function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}

export function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${padTwo(mins)}:${padTwo(secs)}`;
}

export function formatVietnamClock(nowMs: number): string {
  const vnMs = nowMs + 7 * 3600 * 1000;
  const d = new Date(vnMs);
  return `${padTwo(d.getUTCHours())}:${padTwo(d.getUTCMinutes())}:${padTwo(d.getUTCSeconds())}`;
}

export function formatCountdownLabel(parts: CountdownParts): string {
  if (parts.reached) {
    return "Đã bước sang năm mới 2027";
  }
  const time = `${padTwo(parts.hours)}:${padTwo(parts.minutes)}:${padTwo(parts.seconds)}`;
  if (parts.days > 0) {
    return `Còn ${parts.days} ngày ${time} đến giao thừa`;
  }
  return `Còn ${time} đến giao thừa`;
}
