"use client";

import type { ReactNode } from "react";

interface AuthSplitLayoutProps {
  badge: string;
  headline: string;
  subheadline: string;
  reverse?: boolean;
  children: ReactNode;
}

export function AuthSplitLayout({
  badge,
  headline,
  subheadline,
  reverse = false,
  children,
}: AuthSplitLayoutProps) {
  return (
    <div className="mx-auto max-w-5xl py-4">
      <div className="landing-card-shadow animate-fade-up grid overflow-hidden rounded-[32px] border border-line bg-surface lg:grid-cols-12">
        {/* Animated Visual Showcase */}
        <div
          className={`relative hidden flex-col justify-between overflow-hidden bg-panel p-8 text-white lg:col-span-6 lg:flex ${
            reverse ? "lg:order-2" : "lg:order-1"
          }`}
        >
          <div
            aria-hidden="true"
            className="aurora pointer-events-none absolute inset-0 opacity-50"
          >
            <span className="aurora-a" />
            <span className="aurora-c" />
          </div>

          <div className="stagger relative z-10 space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-on-panel backdrop-blur">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" />
              {badge}
            </span>
            <h2 className="text-2xl font-semibold leading-snug tracking-tight text-white">
              {headline}
            </h2>
            <p className="text-sm leading-relaxed text-on-panel/85">
              {subheadline}
            </p>
          </div>

          {/* Animated Visual + Floating Cards */}
          <div className="relative my-6 flex items-center justify-center">
            <div className="animate-float-slow relative w-full overflow-hidden rounded-3xl border border-white/15 bg-primary-hover/50 shadow-2xl transition-transform duration-500 hover:scale-[1.02]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/auth-illustration.jpg"
                alt="Appointly scheduling workspace illustration"
                className="h-60 w-full object-cover"
              />
            </div>

            {/* Floating top-right confirmation pill */}
            <div className="animate-float-delayed absolute -top-3 right-3 rounded-2xl border border-white/20 bg-white/95 px-3.5 py-2 text-xs font-semibold text-panel shadow-lg backdrop-blur">
              ✓ Slot Confirmed · 10:30 AM
            </div>

            {/* Floating bottom-left reminder pill */}
            <div className="animate-float-slow absolute -bottom-3 left-3 rounded-full bg-tint px-4 py-1.5 text-[11px] font-semibold text-heading shadow-lg">
              ✉ Instant email &amp; in-app alerts
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap gap-x-5 gap-y-2 text-xs text-on-panel-soft">
            <span>✓ Zero double-booking</span>
            <span>✓ Local time-zone sync</span>
            <span>✓ Gemini AI discovery</span>
          </div>
        </div>

        {/* Form Column */}
        <div
          className={`animate-fade-in flex flex-col justify-center p-7 sm:p-10 lg:col-span-6 ${
            reverse ? "lg:order-1" : "lg:order-2"
          }`}
          style={{ animationDelay: "120ms" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
