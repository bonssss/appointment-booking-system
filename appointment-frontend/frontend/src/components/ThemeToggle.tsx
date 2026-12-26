"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/Icon";
import { prefersReducedMotion } from "@/lib/motion";
import { getTheme, subscribeTheme, toggleTheme } from "@/lib/theme";

/** Switch themes, spreading the new one out from the button where supported. */
function switchTheme(button: HTMLElement) {
  if (!document.startViewTransition || prefersReducedMotion()) {
    toggleTheme();
    return;
  }
  const box = button.getBoundingClientRect();
  const root = document.documentElement;
  root.style.setProperty("--theme-x", `${box.left + box.width / 2}px`);
  root.style.setProperty("--theme-y", `${box.top + box.height / 2}px`);
  document.startViewTransition(toggleTheme);
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "light");
  const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      type="button"
      onClick={(event) => switchTheme(event.currentTarget)}
      aria-label={label}
      title={label}
      className="flex h-9 w-9 items-center justify-center rounded-full text-body transition hover:bg-sunken hover:text-heading active:scale-95"
    >
      <span key={theme} className="animate-pop">
        <Icon name={theme === "dark" ? "sun" : "moon"} className="h-[18px] w-[18px]" />
      </span>
    </button>
  );
}
