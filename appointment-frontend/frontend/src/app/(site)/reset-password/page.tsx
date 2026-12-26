"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";
import { useAuth } from "@/context/AuthContext";
import { ApiError, apiFetch } from "@/lib/api";

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const readToken = () =>
  new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";

export default function ResetPasswordPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  // The token sits after '#', which only the browser can see: null while rendering on the server.
  const token = useSyncExternalStore<string | null>(subscribeToHash, readToken, () => null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch<void>("/api/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      // The reset ended every session, so drop the one saved in this browser too.
      if (user) await logout();
      router.replace("/login?reset=1");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not change your password. Try again."
      );
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      badge="Password Reset"
      headline="A fresh start for your account."
      subheadline="Choose a new password and you're ready to book again. We'll sign you out on your other devices."
      reverse
    >
      <div className="mx-auto w-full max-w-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
          Password Reset
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold text-heading">
          {token === "" ? "This link is incomplete" : "Choose a new password"}
        </h1>
        {token === "" ? (
          <p className="mt-2 text-sm leading-relaxed text-body">
            Open the link from your email again, or request a new one.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-body">Use at least 8 characters.</p>
            {error && (
              <div
                role="alert"
                className="mt-4 animate-fade-up rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="reset-password"
                    className="block text-xs font-semibold uppercase tracking-wider text-body"
                  >
                    New password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="text-xs font-semibold text-accent hover:text-heading"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <input
                  id="reset-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="ui-input mt-1.5 w-full rounded-2xl px-4 py-2.5 text-sm text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={submitting || !token}
                className="ui-btn-primary mt-2 w-full rounded-full py-3 text-sm font-semibold disabled:opacity-50"
              >
                {submitting ? "Saving..." : "Save new password"}
              </button>
            </form>
          </>
        )}
        <p className="mt-6 text-center text-sm text-body">
          <Link
            href="/forgot-password"
            className="font-semibold text-heading underline decoration-mint underline-offset-4 hover:decoration-heading"
          >
            Request a new link
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
