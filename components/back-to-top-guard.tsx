"use client";

import { useEffect } from "react";

/** ページの一番下からこの距離（px）以内に来たら「トップへ戻る」を隠す */
export const TOTOP_HIDE_NEAR_BOTTOM = 240;

/** 残りスクロール量が少ない（＝一番下付近）かどうか */
export function isNearBottom(scrollY: number, viewport: number, total: number, margin = TOTOP_HIDE_NEAR_BOTTOM) {
  return total - (scrollY + viewport) <= margin;
}

/**
 * 一番下まで来たら <html data-totop-hide> を付けて、「トップへ戻る」を隠す。
 * フッターのリンクや最後の LINE ボタンにボタンが重ならないようにするため（見た目は globals.css）。
 */
export function BackToTopGuard() {
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      frame = 0;
      const hide = isNearBottom(window.scrollY, window.innerHeight, root.scrollHeight);
      if (hide) root.setAttribute("data-totop-hide", "");
      else root.removeAttribute("data-totop-hide");
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      root.removeAttribute("data-totop-hide");
    };
  }, []);
  return null;
}
