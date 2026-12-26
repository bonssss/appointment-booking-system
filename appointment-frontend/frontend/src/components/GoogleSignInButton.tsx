"use client";

import { useEffect, useRef } from "react";

interface GoogleCredentialResponse {
  credential: string;
}

interface GoogleIdApi {
  initialize(config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    ux_mode?: "popup" | "redirect";
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

let gisScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityServices(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gisScriptPromise) {
    gisScriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisScriptPromise = null;
        reject(new Error("Could not load Google Sign-In"));
      };
      document.head.appendChild(script);
    });
  }
  return gisScriptPromise;
}

interface GoogleSignInButtonProps {
  onCredential: (idToken: string) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
}

/**
 * Renders Google's official Identity Services button (popup flow).
 * Hidden automatically when NEXT_PUBLIC_GOOGLE_CLIENT_ID is not configured.
 */
export function GoogleSignInButton({
  onCredential,
  onError,
  disabled = false,
}: GoogleSignInButtonProps) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  const errorRef = useRef(onError);

  // Google keeps the first callback it is given, so route it through a ref that
  // always points at the latest handler.
  useEffect(() => {
    callbackRef.current = onCredential;
    errorRef.current = onError;
  });

  useEffect(() => {
    if (!clientId) return;
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;

    loadGoogleIdentityServices()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => callbackRef.current(response.credential),
          ux_mode: "popup",
        });
        container.querySelector("[data-gis-skeleton]")?.remove();
        window.google.accounts.id.renderButton(container, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "signin_with",
          width: 320,
        });
      })
      .catch(() =>
        errorRef.current?.("Could not load Google Sign-In. Check your connection.")
      );

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (!clientId) return null;

  return (
    <div
      ref={containerRef}
      aria-label="Sign in with Google"
      className={`flex min-h-11 items-center justify-center ${
        disabled ? "pointer-events-none opacity-50" : ""
      }`}
    >
      <div
        data-gis-skeleton
        className="h-11 w-full max-w-[320px] animate-pulse rounded-full bg-sunken"
      />
    </div>
  );
}
