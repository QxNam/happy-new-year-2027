import { useCallback, useEffect, useState } from "react";

export interface MobileGameLayoutState {
  width: number;
  height: number;
  isTouchDevice: boolean;
  isLandscapePhone: boolean;
  isPortraitPhone: boolean;
  isMobileLayout: boolean;
  requestLandscapeMode: () => Promise<boolean>;
}

function readViewportState() {
  if (typeof window === "undefined") {
    return {
      width: 1280,
      height: 720,
      isTouchDevice: false,
      isLandscapePhone: false,
      isPortraitPhone: false,
      isMobileLayout: false,
    };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const coarsePointer =
    typeof window.matchMedia === "function" &&
    (window.matchMedia("(pointer: coarse)").matches ||
      window.matchMedia("(hover: none)").matches);
  const hasTouch = coarsePointer || navigator.maxTouchPoints > 0;
  const isLandscapePhone = height <= 520 && width > height;
  const isPortraitPhone = width < 640 && height >= width;
  const isMobileLayout = isPortraitPhone || isLandscapePhone || (hasTouch && width <= 1024);

  return {
    width,
    height,
    isTouchDevice: hasTouch || isPortraitPhone || isLandscapePhone,
    isLandscapePhone,
    isPortraitPhone,
    isMobileLayout,
  };
}

export function useMobileGameLayout(): MobileGameLayoutState {
  const [state, setState] = useState(readViewportState);

  useEffect(() => {
    const update = () => setState(readViewportState());
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    const mq = window.matchMedia("(pointer: coarse)");
    mq.addEventListener?.("change", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      mq.removeEventListener?.("change", update);
    };
  }, []);

  const requestLandscapeMode = useCallback(async (): Promise<boolean> => {
    try {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && rootEl.requestFullscreen) {
        await rootEl.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked on iOS Safari; continue to orientation lock attempt.
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (orientation: "landscape") => Promise<void>;
      };
      if (orientation && typeof orientation.lock === "function") {
        await orientation.lock("landscape");
        return true;
      }
    } catch {
      // Browser does not allow programmatic orientation lock; user rotates physically.
    }
    return false;
  }, []);

  return {
    ...state,
    requestLandscapeMode,
  };
}
