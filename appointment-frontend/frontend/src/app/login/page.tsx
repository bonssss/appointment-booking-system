"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthSplitLayout } from "@/components/AuthSplitLayout";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const user = await login(email, password);
      if (user.role === "Admin") {
        router.push("/admin");
      } else if (user.role === "Provider") {
        router.push("/provider");
      } else {
        router.push("/providers");
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to sign in. Try again."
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
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#705a49]">
          Sign In
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold text-[#322214]">
          Access your account
        </h1>
        <p className="mt-1 text-sm text-[#4e453e]">
          Enter your credentials to continue to Appointly.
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
              htmlFor="login-email"
              className="block text-xs font-semibold uppercase tracking-wider text-[#4e453e]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm text-[#1e1b1a] transition focus:border-[#322214] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold uppercase tracking-wider text-[#4e453e]"
              >
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="text-xs font-semibold text-[#705a49] hover:text-[#322214]"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm text-[#1e1b1a] transition focus:border-[#322214] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full rounded-full bg-[#322214] py-3 text-sm font-semibold text-white transition hover:bg-[#4a3728] active:scale-[0.99] disabled:opacity-50"
          >
            {submitting ? "Signing in..." : "Sign In →"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#4e453e]">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-semibold text-[#322214] underline decoration-[#dec1ac] underline-offset-4 hover:decoration-[#322214]"
          >
            Get started for free
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
