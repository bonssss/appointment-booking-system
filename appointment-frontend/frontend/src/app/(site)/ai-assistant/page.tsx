"use client";

import Link from "next/link";
import { AiChat } from "@/components/AiChat";
import { useAuth } from "@/context/AuthContext";
import { loginHref } from "@/lib/navigation";

export default function AiAssistantPage() {
  const { user, isLoading } = useAuth();

  if (!user && isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6" role="status" aria-label="Loading">
        <div className="skeleton h-28" />
        <div className="skeleton h-80" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-line bg-surface p-10 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
          Appointly Assistant
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-heading">
          Sign in to chat with the assistant
        </h1>
        <p className="mt-2 text-sm text-body">
          Ask how Appointly works, or describe what you need and book from
          real open times.
        </p>
        <Link
          href={loginHref("/ai-assistant")}
          className="mt-6 inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  // Key by user so switching accounts never leaks chat state.
  return <AiChat key={user.id} user={user} />;
}
