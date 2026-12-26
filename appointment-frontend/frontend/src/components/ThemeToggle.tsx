"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/Icon";
import { getTheme, subscribeTheme, toggleTheme } from "@/lib/theme";

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "light");
  const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      type="button"
      onClick={toggleTheme}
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
