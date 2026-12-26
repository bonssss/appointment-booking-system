"use client";

import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/** A whole number that rolls from its previous value to the new one. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    if (from === value || prefersReducedMotion()) {
      shown.current = value;
      el.textContent = String(value);
      return;
    }
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const progress = Math.min((now - start) / 700, 1);
      shown.current = Math.round(from + (value - from) * (1 - (1 - progress) ** 4));
      el.textContent = String(shown.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    el.textContent = String(from);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <span ref={ref} className="tabular-nums">{String(value)}</span>;
}
