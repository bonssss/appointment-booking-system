"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";
import { GoogleSignInPanel } from "@/components/GoogleSignInPanel";
import { GoogleRoleModal } from "@/components/GoogleRoleModal";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { postLoginPath } from "@/lib/navigation";

export default function LoginPage() {
  const { login, loginWithGoogle, completeGoogleRole, sessionEpoch } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const notice = searchParams.has("reset")
    ? "Password changed. Sign in with your new password."
    : searchParams.has("registered")
      ? "Account created. Sign in to continue."
      : null;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingGoogleToken, setPendingGoogleToken] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const user = await login(email, password);
      setEmail("");
      setPassword("");
      setShowPassword(false);
      router.push(postLoginPath(user.role));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to sign in. Try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const redirectForRole = (role: string) => router.push(postLoginPath(role));

  const handleGoogleCredential = async (idToken: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const { user, isNewUser } = await loginWithGoogle(idToken);
      if (isNewUser) {
        // New Google accounts choose Customer/Provider in a follow-up dialog.
        setPendingGoogleToken(idToken);
        return;
      }
      redirectForRole(user.role);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Google sign-in failed. Try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmGoogleRole = async (role: "Customer" | "Provider") => {
    if (!pendingGoogleToken) return;
    setError(null);
    setSubmitting(true);
    try {
      const user = await completeGoogleRole(pendingGoogleToken, role);
      setPendingGoogleToken(null);
      redirectForRole(user.role);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not save your account type."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      badge="Welcome Back"
      headline="Your schedule, effortlessly organized."
      subheadline="Sign in to manage bookings, view real-time availability, or connect with your customers."
      reverse
    >
      <div className="mx-auto w-full max-w-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
          Sign In
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold text-heading">
          Access your account
        </h1>
        <p className="mt-1 text-sm text-body">
          Enter your credentials to continue to Appointly.
        </p>

        {notice && !error && (
          <div
            role="status"
            className="mt-4 animate-fade-up rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {notice}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="mt-4 animate-fade-up rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form
          key={sessionEpoch}
          onSubmit={handleSubmit}
          autoComplete="off"
          className="mt-6 space-y-4"
        >
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold uppercase tracking-wider text-body"
            >
              Email
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="off"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="ui-input mt-1.5 w-full rounded-2xl px-4 py-2.5 text-sm text-ink"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold uppercase tracking-wider text-body"
              >
                Password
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
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="ui-input mt-1.5 w-full rounded-2xl px-4 py-2.5 text-sm text-ink"
            />
            <div className="mt-2 text-right">
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-accent hover:text-heading"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="ui-btn-primary mt-2 w-full rounded-full py-3 text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? "Signing in..." : "Sign In →"}
          </button>
        </form>

        <GoogleSignInPanel
          onCredential={(token) => void handleGoogleCredential(token)}
          disabled={submitting}
        />

        <p className="mt-6 text-center text-sm text-body">
          Don&apos;t have an account?{" "}
          <Link
            href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}
            className="font-semibold text-heading underline decoration-mint underline-offset-4 hover:decoration-heading"
          >
            Get started for free
          </Link>
        </p>
      </div>
      {pendingGoogleToken && (
        <GoogleRoleModal
          onConfirm={handleConfirmGoogleRole}
          submitting={submitting}
          error={error}
        />
      )}
    </AuthSplitLayout>
  );
}
