import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-white/70 bg-[#f9f2ef] py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-[#4e453e] sm:flex-row sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold text-[#322214]"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#eadfd5] text-xs font-bold text-[#322214]">
            A
          </span>
          <span>Appointly</span>
        </Link>

        <p className="text-xs text-[#5f5e5b]">
          © 2026 Appointly. All rights reserved.
        </p>

        <div className="flex flex-wrap items-center gap-5 text-xs">
          <Link href="/providers" className="hover:text-[#322214]">
            Providers
          </Link>
          <Link href="/ai-assistant" className="hover:text-[#322214]">
            AI Assistant
          </Link>
          <Link href="/login" className="hover:text-[#322214]">
            Sign In
          </Link>
          <Link href="/register" className="hover:text-[#322214]">
            Create Account
          </Link>
        </div>
      </div>
    </footer>
  );
}
