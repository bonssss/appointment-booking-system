"use client";

import { GoogleSignInButton } from "@/components/GoogleSignInButton";

interface GoogleSignInPanelProps {
  onCredential: (idToken: string) => void;
  disabled?: boolean;
}

/** Google sign-in divider + official Identity Services button. */
export function GoogleSignInPanel({
  onCredential,
  disabled = false,
}: GoogleSignInPanelProps) {
  if (!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-xs text-[#705a49]">
        <span className="h-px flex-1 bg-[#d2c4bb]" />
        <span>or continue with Google</span>
        <span className="h-px flex-1 bg-[#d2c4bb]" />
      </div>
      <GoogleSignInButton onCredential={onCredential} disabled={disabled} />
    </div>
  );
}
