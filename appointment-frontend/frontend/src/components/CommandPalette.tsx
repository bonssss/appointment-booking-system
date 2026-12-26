"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { useDebounced } from "@/lib/hooks";
import { homeForRole } from "@/lib/navigation";
import { toggleTheme } from "@/lib/theme";
import type { PagedResponse, ProviderProfileDto } from "@/types/api";

const OPEN_EVENT = "appointly:command";

export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

interface Command {
  id: string;
  label: string;
  hint?: string;
  icon: IconName;
  run: () => void;
}

/** Ctrl/⌘ K: jump to any page or search providers from anywhere. */
export function CommandPalette() {
  const { user } = useAuth();
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [found, setFound] = useState<{ query: string; items: ProviderProfileDto[] }>({
    query: "",
    items: [],
  });
  const term = useDebounced(query.trim(), 200);

  useEffect(() => {
    const show = () => {
      if (dialogRef.current?.open) return;
      setQuery("");
      setIndex(0);
      setOpen(true);
      dialogRef.current?.showModal();
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialogRef.current?.open) dialogRef.current.close();
        else show();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, show);
    };
  }, []);

  useEffect(() => {
    if (!open || term.length < 2) return;
    let active = true;
    apiFetch<PagedResponse<ProviderProfileDto>>(
      `/api/v1/providers?search=${encodeURIComponent(term)}&page=1&pageSize=5`
    )
      .then((res) => active && setFound({ query: term, items: res.items }))
      .catch(() => active && setFound({ query: term, items: [] }));
    return () => {
      active = false;
    };
  }, [open, term]);

  const go = (href: string) => () => router.push(href);
  const pages: Command[] = [
    { id: "providers", label: "Find a provider", icon: "search", run: go("/providers") },
    { id: "ai", label: "Ask the AI assistant", icon: "chat", run: go("/ai-assistant") },
    ...(user
      ? [
          {
            id: "home",
            label: user.role === "Customer" ? "My appointments" : "Dashboard",
            icon: "calendar" as const,
            run: go(homeForRole(user.role)),
          },
          { id: "account", label: "Your account", icon: "user" as const, run: go("/account") },
          { id: "notifications", label: "Notifications", icon: "bell" as const, run: go("/notifications") },
        ]
      : [
          { id: "login", label: "Sign in", icon: "user" as const, run: go("/login") },
          { id: "register", label: "Create an account", icon: "spark" as const, run: go("/register") },
        ]),
    { id: "theme", label: "Toggle dark mode", icon: "moon", run: toggleTheme },
  ];

  const text = query.trim().toLowerCase();
  const commands: Command[] = [
    ...pages.filter((command) => command.label.toLowerCase().includes(text)),
    ...(text.length >= 2 && found.query.toLowerCase() === text
      ? found.items.map((provider) => ({
          id: `provider-${provider.id}`,
          label: provider.displayName,
          hint: provider.address ?? provider.timeZoneId,
          icon: "briefcase" as const,
          run: go(`/providers/${provider.id}`),
        }))
      : []),
  ];
  const selected = Math.min(index, commands.length - 1);

  const execute = (command?: Command) => {
    if (!command) return;
    dialogRef.current?.close();
    command.run();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (commands.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setIndex((selected + step + commands.length) % commands.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      execute(commands[selected]);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command menu"
      onClose={() => setOpen(false)}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="dialog-panel mx-auto mt-[14vh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-3xl border border-line bg-surface p-0 text-ink shadow-2xl"
    >
      {open && (
        <div className="animate-pop">
          <div className="flex items-center gap-3 border-b border-line px-5">
            <Icon name="search" className="h-4 w-4 shrink-0 text-faint" />
            <input
              autoFocus
              role="combobox"
              aria-expanded="true"
              aria-controls="command-list"
              aria-activedescendant={commands[selected] ? `command-${commands[selected].id}` : undefined}
              aria-label="Search pages and providers"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setIndex(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Search pages, providers or services..."
              className="w-full bg-transparent py-4 text-sm !outline-none placeholder:text-faint"
            />
            <kbd className="rounded-md border border-line bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-faint">
              Esc
            </kbd>
          </div>
          <ul id="command-list" role="listbox" aria-label="Results" className="max-h-80 overflow-y-auto p-2">
            {commands.map((command, i) => (
              <li
                key={command.id}
                id={`command-${command.id}`}
                role="option"
                aria-selected={i === selected}
                onMouseMove={() => setIndex(i)}
                onClick={() => execute(command)}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm ${
                  i === selected ? "bg-tint text-heading" : "text-body"
                }`}
              >
                <Icon name={command.icon} />
                <span className="font-medium">{command.label}</span>
                {command.hint && (
                  <span className="ml-auto truncate text-xs text-faint">{command.hint}</span>
                )}
              </li>
            ))}
            {commands.length === 0 && (
              <li className="px-3.5 py-6 text-center text-sm text-faint">No matches</li>
            )}
          </ul>
        </div>
      )}
    </dialog>
  );
}
