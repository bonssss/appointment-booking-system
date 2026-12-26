"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useNow } from "@/lib/hooks";
import { useOnScreen, useReducedMotion } from "@/lib/motion";

/*
 * The hero acts out one booking, then starts over:
 * 0 rest, 1 to the day, 2 day picked, 3 to the time, 4 time picked,
 * 5 pressed, 6 pending, 7 confirmed.
 */
const STEP_MS = [1300, 900, 900, 900, 1000, 800, 1700, 4200];
const LAST = STEP_MS.length - 1;
const PICKED_DAY = 3;
const PICKED_SLOT = 4;
const SLOTS_BEFORE = ["09:00", "09:30", "11:00", "13:30", "15:00", "16:30"];
const SLOTS_AFTER = ["09:00", "10:15", "11:30", "13:00", "14:00", "15:30"];

export function BookingDemo() {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const onScreen = useOnScreen(rootRef);
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [currentStep, setStep] = useState(0);
  const step = reduced ? LAST : currentStep;
  const now = useNow();

  useEffect(() => {
    if (reduced || paused || !onScreen) return;
    const id = setTimeout(() => setStep((s) => (s === LAST ? 0 : s + 1)), STEP_MS[currentStep]);
    return () => clearTimeout(id);
  }, [currentStep, onScreen, paused, reduced]);

  // Glide the pointer to whatever this step is about to press.
  useEffect(() => {
    const stage = stageRef.current;
    const cursor = cursorRef.current;
    if (!stage || !cursor) return;
    const target = step === 0 || step > 5 ? "rest" : step < 3 ? "day" : step < 4 ? "slot" : "submit";
    const el = stage.querySelector<HTMLElement>(`[data-target="${target}"]`);
    const box = stage.getBoundingClientRect();
    const to = el?.getBoundingClientRect();
    const x = to ? to.left - box.left + to.width * 0.6 : box.width * 0.82;
    const y = to ? to.top - box.top + to.height * 0.55 : box.height * 0.97;
    cursor.style.transform = `translate(${x}px, ${y}px)`;
  }, [step]);

  const dayPicked = step >= 2;
  const slotPicked = step >= 4;
  const days = Array.from({ length: 7 }, (_, i) => {
    if (!now) return null;
    const day = new Date(now);
    day.setDate(day.getDate() + i);
    return day;
  });
  const activeDay = dayPicked ? PICKED_DAY : 0;

  return (
    <div ref={rootRef} className="relative">
      <div
        role="img"
        aria-label="Animated example: a customer picks a day and a time, sends the request, and the provider confirms it."
      >
        <div ref={stageRef} aria-hidden="true" className="landing-card-shadow relative rounded-[28px] border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-base font-semibold text-white">S</span>
              <div>
                <p className="text-sm font-semibold text-ink">Strategy consult</p>
                <p className="text-xs text-accent">30 min · $90</p>
              </div>
            </div>
            <span className="flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-[11px] font-semibold text-heading">
              <span className="animate-soft-pulse h-1.5 w-1.5 rounded-full bg-brand" /> Live times
            </span>
          </div>

          <div className="relative mt-5 grid grid-cols-7 text-center">
            {/* One marker that slides between days instead of blinking. */}
            <span
              className="absolute inset-y-0 left-0 w-[14.2857%] px-0.5 transition-transform duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
              style={{ transform: `translateX(${activeDay * 100}%)` }}
            >
              <span className="block h-full rounded-2xl bg-primary shadow-lg" />
            </span>
            {days.map((day, i) => (
              <span
                key={i}
                data-target={i === PICKED_DAY ? "day" : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center transition-colors duration-300 ${
                  i === activeDay ? "text-white" : "text-body"
                }`}
              >
                <span className="text-[10px] font-medium opacity-80">{day?.toLocaleDateString(undefined, { weekday: "short" })}</span>
                <span className="text-sm font-semibold">{day?.getDate()}</span>
              </span>
            ))}
          </div>

          <div key={dayPicked ? "after" : "before"} className="stagger mt-5 grid grid-cols-3 gap-2">
            {(dayPicked ? SLOTS_AFTER : SLOTS_BEFORE).map((time, i) => {
              const picked = slotPicked && i === PICKED_SLOT;
              return (
                <span
                  key={time}
                  data-target={dayPicked && i === PICKED_SLOT ? "slot" : undefined}
                  className={`rounded-xl border py-2.5 text-center text-sm font-semibold transition-all duration-300 ${
                    picked
                      ? "scale-105 border-brand bg-brand text-white shadow-lg"
                      : `border-line bg-canvas text-heading ${slotPicked ? "opacity-45" : ""}`
                  }`}
                >
                  {time}
                </span>
              );
            })}
          </div>

          <div className="relative mt-5 h-16">
            {step < 6 ? (
              <span
                data-target="submit"
                className={`flex h-full items-center justify-center overflow-hidden rounded-2xl text-sm font-semibold text-white transition-all duration-300 ${
                  slotPicked ? "bg-primary" : "bg-primary/45"
                } ${step === 5 ? "scale-95" : ""}`}
              >
                {step === 5 ? "Sending…" : slotPicked ? "Request 14:00" : "Pick a time"}
              </span>
            ) : (
              <div className="animate-slide-up flex h-full items-center gap-3.5 rounded-2xl bg-subtle px-4">
                <span className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition-colors duration-500 ${step === LAST ? "burst bg-brand" : "bg-amber-500"}`}>
                  {step === LAST ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                      <path d="M5 13l4 4L19 7" pathLength={1} className="draw-check" />
                    </svg>
                  ) : (
                    <Icon name="clock" className="h-5 w-5" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span key={step} className="animate-fade-in block text-sm font-semibold text-ink">
                    {step === LAST ? "Confirmed for 14:00" : "Waiting for the provider"}
                  </span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-tint">
                    <span className={`block h-full origin-left rounded-full bg-brand transition-transform duration-700 ${step === LAST ? "scale-x-100" : "scale-x-50"}`} />
                  </span>
                </span>
              </div>
            )}
          </div>

          <span
            ref={cursorRef}
            className={`demo-cursor pointer-events-none absolute left-0 top-0 z-20 ${reduced || step === 0 || step > 5 ? "opacity-0" : ""}`}
          >
            <svg key={step} viewBox="0 0 24 24" className={`h-7 w-7 drop-shadow-md ${[2, 4, 5].includes(step) ? "demo-click" : ""}`}>
              <path d="M5 3l14 7.5-6.2 1.8L9.7 18z" fill="var(--color-heading)" stroke="var(--color-surface)" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </span>
        </div>

        {/* What each side hears about it */}
        <div aria-hidden="true" className="pointer-events-none">
          {step >= 6 && (
            <span className="landing-card-shadow toast-in absolute -top-5 left-3 z-10 flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-xs font-semibold text-ink sm:-left-6">
              <Icon name="bell" className="ring-once h-4 w-4 text-accent" /> New request for the provider
            </span>
          )}
          {step === LAST && (
            <span className="toast-in absolute -bottom-5 right-3 z-10 flex items-center gap-2 rounded-2xl bg-panel px-3.5 py-2.5 text-xs font-semibold text-white shadow-xl sm:-right-5" style={{ animationDelay: "350ms" }}>
              <Icon name="check" className="h-4 w-4 text-on-panel-soft" /> Customer notified
            </span>
          )}
        </div>
      </div>

      {!reduced && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="absolute -bottom-10 left-3 rounded-full px-3 py-1.5 text-xs font-semibold text-faint transition hover:bg-sunken hover:text-heading"
        >
          {paused ? "Play animation" : "Pause animation"}
        </button>
      )}
    </div>
  );
}
