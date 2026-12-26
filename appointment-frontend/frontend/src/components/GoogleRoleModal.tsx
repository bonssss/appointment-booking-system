"use client";

import { useState } from "react";
import { createPortal } from "react-dom";

type Role = "Customer" | "Provider";

interface GoogleRoleModalProps {
  onConfirm: (role: Role) => Promise<void>;
  submitting: boolean;
  error: string | null;
}

const OPTIONS: { value: Role; title: string; description: string }[] = [
  {
    value: "Customer",
    title: "Customer",
    description: "Discover providers, check live slots, and book appointments.",
  },
  {
    value: "Provider",
    title: "Provider",
    description: "Publish services, manage your schedule, and accept bookings (admin approval required).",
  },
];

/** Shown once, right after a brand-new Google account is authenticated. */
export function GoogleRoleModal({
  onConfirm,
  submitting,
  error,
}: GoogleRoleModalProps) {
  const [role, setRole] = useState<Role>("Customer");

  // Portal to body so AuthSplitLayout's overflow-hidden / animated transform
  // cannot clip or stack over the dialog.
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-role-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="animate-pop w-full max-w-md rounded-3xl border border-line bg-surface p-7 shadow-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
          One last step
        </p>
        <h2
          id="google-role-title"
          className="mt-1.5 text-2xl font-semibold text-heading"
        >
          How will you use Appointly?
        </h2>
        <p className="mt-1 text-sm text-body">
          Choose your account type to finish setting up your new Google account.
        </p>

        <div
          role="radiogroup"
          aria-label="Account type"
          className="mt-5 space-y-2.5"
        >
          {OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={role === opt.value}
              onClick={() => setRole(opt.value)}
              className={`w-full rounded-2xl border p-4 text-left transition-all duration-200 ${
                role === opt.value
                  ? "border-primary bg-subtle shadow-xs"
                  : "border-line hover:border-line-strong hover:bg-canvas"
              }`}
            >
              <p className="text-sm font-semibold text-heading">{opt.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-body">
                {opt.description}
              </p>
            </button>
          ))}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {error}
          </p>
        )}

        <button
          type="button"
          autoFocus
          disabled={submitting}
          onClick={() => void onConfirm(role)}
          className="ui-btn-primary mt-5 w-full rounded-full py-3 text-sm font-semibold disabled:opacity-50"
        >
          {submitting ? "Setting up..." : "Continue →"}
        </button>
      </div>
    </div>,
    document.body
  );
}
