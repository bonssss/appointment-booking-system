"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";
import { ApiError, apiFetch } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/v1/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: email.trim() }),
      });
      setSentTo(email.trim());
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not send the link. Try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      badge="Password Reset"
      headline="Back to your schedule in a minute."
      subheadline="We'll email you a link to choose a new password. Your bookings stay just as you left them."
      reverse
    >
      <div className="mx-auto w-full max-w-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
          Password Reset
        </p>
        {sentTo ? (
          <div role="status" className="animate-fade-up">
            <h1 className="mt-1.5 text-2xl font-semibold text-heading">
              Check your email
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-body">
              If an account uses{" "}
              <strong className="break-words font-semibold text-heading">{sentTo}</strong>,
              a reset link is on its way. It works once and expires in 30 minutes.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-body">
              Nothing there? Check your spam folder, or wait a minute and try again.
            </p>
            <button
              type="button"
              onClick={() => setSentTo(null)}
              className="ui-btn-primary mt-6 w-full rounded-full py-3 text-sm font-semibold"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <h1 className="mt-1.5 text-2xl font-semibold text-heading">
              Reset your password
            </h1>
            <p className="mt-1 text-sm text-body">
              Enter your account email and we&apos;ll send you a link.
            </p>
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
                <label
                  htmlFor="forgot-email"
                  className="block text-xs font-semibold uppercase tracking-wider text-body"
                >
                  Email
                </label>
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={255}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="ui-input mt-1.5 w-full rounded-2xl px-4 py-2.5 text-sm text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="ui-btn-primary mt-2 w-full rounded-full py-3 text-sm font-semibold disabled:opacity-50"
              >
                {submitting ? "Sending..." : "Email me a link"}
              </button>
            </form>
          </>
        )}
        <p className="mt-6 text-center text-sm text-body">
          <Link
            href="/login"
            className="font-semibold text-heading underline decoration-mint underline-offset-4 hover:decoration-heading"
          >
            Back to sign in
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
