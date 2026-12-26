"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AiChat } from "@/components/AiChat";
import { Icon } from "@/components/Icon";
import { useAuth } from "@/context/AuthContext";
import { loginHref } from "@/lib/navigation";

// The assistant page has the full chat, and sign-in pages should stay focused.
const HIDDEN_ON = ["/ai-assistant", "/login", "/register", "/forgot-password", "/reset-password"];

/** Floating button that opens the assistant on any page. */
export function ChatWidget() {
  const pathname = usePathname();
  const { user, isLoading } = useAuth();
  const [open, setOpen] = useState(false);
  // Mounted on first open and then kept, so closing never loses a pending reply.
  const [started, setStarted] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector("input")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (isLoading || HIDDEN_ON.includes(pathname)) return null;

  return (
    <>
      <div
        ref={panelRef}
        id="assistant-panel"
        role="dialog"
        aria-label="Appointly assistant"
        className={`landing-card-shadow fixed inset-x-3 bottom-20 z-40 h-[min(600px,calc(100dvh-11rem))] flex-col overflow-hidden rounded-3xl border border-line bg-surface sm:left-auto sm:right-6 sm:w-[390px] ${
          open ? "flex animate-fade-in" : "hidden"
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-line bg-subtle px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tint text-heading">
              <Icon name="spark" />
            </span>
            <div>
              <p className="text-sm font-semibold text-heading">Appointly Assistant</p>
              <p className="text-[11px] text-accent">Ask how things work or find a time</p>
            </div>
          </div>
          <Link
            href="/ai-assistant"
            onClick={() => setOpen(false)}
            className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-body underline-offset-2 hover:underline"
          >
            Full page
          </Link>
        </div>

        {started &&
          (user ? (
            <AiChat key={user.id} user={user} compact />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
              <p className="text-sm text-body">
                Sign in to ask how Appointly works or to find an open time.
              </p>
              <Link
                href={loginHref(pathname)}
                onClick={() => setOpen(false)}
                className="ui-btn-primary rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                Sign In
              </Link>
            </div>
          ))}
      </div>

      {/* .ui-btn-primary sets its own position, so the wrapper does the placing. */}
      <div className="fixed bottom-4 right-4 z-40 sm:right-6">
        <button
          ref={toggleRef}
          type="button"
          onClick={() => {
            setStarted(true);
            setOpen((value) => !value);
          }}
          aria-expanded={open}
          aria-controls="assistant-panel"
          aria-label={open ? "Close assistant" : "Open assistant"}
          className="ui-btn-primary flex h-12 w-12 items-center justify-center rounded-full shadow-lg"
        >
          <Icon name={open ? "close" : "chat"} className="h-5 w-5" />
        </button>
      </div>
    </>
  );
}
