"use client";

import { useEffect } from "react";

const ATTR = "data-training-target";
const PULSE = "data-training-pulse";

const selector = (ids: string[]) => ids.map((id) => `[data-testid="${CSS.escape(id)}"]`).join(",");

/**
 * Outline the elements the current step is about (by data-testid), and keep doing it as the page
 * re-renders. Removed when the step changes or the panel closes.
 */
export function useHighlight(ids: string[], enabled: boolean) {
  const key = ids.join("|");
  useEffect(() => {
    if (!enabled || !key) return;
    const list = key.split("|");
    const apply = () => {
      document.querySelectorAll(selector(list)).forEach((el) => {
        if (!el.hasAttribute(ATTR)) el.setAttribute(ATTR, "");
      });
    };
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(apply);
    });
    apply();
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.querySelectorAll(`[${ATTR}]`).forEach((el) => el.removeAttribute(ATTR));
    };
  }, [key, enabled]);
}

/** Scroll to the first visible target and make it pulse. False when none is on this page. */
export function showMe(ids: string[]): boolean {
  if (!ids.length) return false;
  const els = [...document.querySelectorAll<HTMLElement>(selector(ids))].filter((el) => el.offsetParent !== null);
  if (!els.length) return false;
  els[0].scrollIntoView({ behavior: "smooth", block: "center" });
  for (const el of els) {
    el.removeAttribute(PULSE);
    void el.offsetWidth; // restart the animation
    el.setAttribute(PULSE, "");
    setTimeout(() => el.removeAttribute(PULSE), 2400);
  }
  if (els[0] instanceof HTMLInputElement || els[0] instanceof HTMLSelectElement || els[0] instanceof HTMLTextAreaElement) els[0].focus({ preventScroll: true });
  return true;
}
