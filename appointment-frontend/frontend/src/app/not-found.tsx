import Link from "next/link";

export default function NotFound() {
  return (
    <div className="animate-fade-up flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
      <h2 className="text-2xl font-semibold">404 — Page not found</h2>
      <p className="text-sm opacity-70">
        The page you are looking for does not exist.
      </p>
      <Link
        href="/"
        className="text-sm font-medium underline underline-offset-4 hover:opacity-80"
      >
        Return home
      </Link>
    </div>
  );
}
