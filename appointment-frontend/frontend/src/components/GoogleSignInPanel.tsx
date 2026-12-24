"use client";

import { useState } from "react";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

type GoogleRole = "Customer" | "Provider";

interface GoogleSignInPanelProps {
  onCredential: (idToken: string, role: GoogleRole) => void;
  disabled?: boolean;
}

/** Google sign-in block with a role chooser for brand-new Google accounts. */
export function GoogleSignInPanel({
  onCredential,
  disabled = false,
}: GoogleSignInPanelProps) {
  const [role, setRole] = useState<GoogleRole>("Customer");

  if (!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-xs text-[#705a49]">
        <span className="h-px flex-1 bg-[#d2c4bb]" />
        <span>or continue with Google</span>
        <span className="h-px flex-1 bg-[#d2c4bb]" />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <span className="text-[#705a49]">New account as:</span>
        <div
          role="radiogroup"
          aria-label="Role for new Google accounts"
          className="inline-flex rounded-full bg-[#f3ecea] p-0.5"
        >
          {(["Customer", "Provider"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              role="radio"
              aria-checked={role === opt}
              onClick={() => setRole(opt)}
              className={`rounded-full px-3 py-1 font-semibold transition-all duration-200 ${
                role === opt
                  ? "bg-[#322214] text-white shadow-xs"
                  : "text-[#4e453e] hover:text-[#322214]"
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <GoogleSignInButton
        onCredential={(idToken) => onCredential(idToken, role)}
        disabled={disabled}
      />

      <p className="text-center text-[11px] text-[#80756d]">
        Applies to new Google accounts only; existing accounts keep their role.
        New Provider profiles require admin approval.
      </p>
    </div>
  );
}
