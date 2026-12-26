"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";
import { GoogleSignInPanel } from "@/components/GoogleSignInPanel";
import { GoogleRoleModal } from "@/components/GoogleRoleModal";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { postLoginPath } from "@/lib/navigation";

export default function RegisterPage() {
  const { register, loginWithGoogle, completeGoogleRole, sessionEpoch } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"Customer" | "Provider">("Customer");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingGoogleToken, setPendingGoogleToken] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await register(name, email, password, role);
      setName("");
      setEmail("");
      setPassword("");
      setShowPassword(false);
      const params = new URLSearchParams({ registered: "1" });
      const next = new URLSearchParams(window.location.search).get("next");
      if (next) params.set("next", next);
      router.push(`/login?${params.toString()}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to create account. Try again."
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
      badge="Start Free"
      headline="Book trusted specialists in seconds."
      subheadline="Create your account to check live availability, receive automated email reminders, and discover slots with Gemini AI."
    >
      <div className="mx-auto w-full max-w-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
          Get Started
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold text-heading">
          Create your account
        </h1>
        <p className="mt-1 text-sm text-body">
          Register as a customer to book and manage appointments.
        </p>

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
              htmlFor="register-name"
              className="block text-xs font-semibold uppercase tracking-wider text-body"
            >
              Full Name
            </label>
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="off"
              required
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Johnson"
              className="ui-input mt-1.5 w-full rounded-2xl px-4 py-2.5 text-sm text-ink"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold uppercase tracking-wider text-body"
            >
              Email
            </label>
            <input
              id="register-email"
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
                htmlFor="register-password"
                className="block text-xs font-semibold uppercase tracking-wider text-body"
              >
                Password (min 8 chars)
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
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="ui-input mt-1.5 w-full rounded-2xl px-4 py-2.5 text-sm text-ink"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-body">
              I am registering as
            </span>
            <div
              role="radiogroup"
              aria-label="Account type"
              className="mt-1.5 flex gap-2"
            >
              {(
                [
                  { value: "Customer", label: "Customer" },
                  { value: "Provider", label: "Provider" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={role === opt.value}
                  onClick={() => setRole(opt.value)}
                  className={`flex-1 rounded-2xl border px-3 py-2.5 text-sm font-medium transition-all duration-200 active:scale-[0.97] ${
                    role === opt.value
                      ? "border-primary bg-primary text-white"
                      : "border-line-strong bg-canvas text-body hover:bg-subtle"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="ui-btn-primary mt-2 w-full rounded-full py-3 text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? "Creating account..." : "Create Account →"}
          </button>
        </form>

        <GoogleSignInPanel
          onCredential={(token) => void handleGoogleCredential(token)}
          disabled={submitting}
        />

        <p className="mt-6 text-center text-sm text-body">
          By creating an account you agree to the{" "}
          <Link href="/terms" className="underline underline-offset-4 hover:text-heading">
            terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-4 hover:text-heading">
            privacy policy
          </Link>
          .
        </p>

        <p className="mt-3 text-center text-sm text-body">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-heading underline decoration-mint underline-offset-4 hover:decoration-heading"
          >
            Sign in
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
