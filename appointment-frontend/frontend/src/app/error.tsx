"use client";

import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="animate-fade-up flex min-h-[40vh] flex-col items-center justify-center gap-4 text-center">
      <h2 className="text-xl font-semibold">Something went wrong</h2>
      <p className="max-w-md text-sm opacity-70">
        An unexpected error occurred. You can try again or return home.
      </p>
      {error.digest ? (
        <code className="text-xs opacity-60">{error.digest}</code>
      ) : null}
      <button
        onClick={reset}
        className="ui-btn-primary rounded-full px-6 py-2.5 text-sm font-semibold"
      >
        Try again
      </button>
      <Link
        href="/"
        className="text-sm underline underline-offset-4 hover:opacity-80"
      >
        Return home
      </Link>
    </div>
  );
}
