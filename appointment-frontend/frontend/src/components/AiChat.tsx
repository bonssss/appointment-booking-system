"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { notifyNotificationsChanged } from "@/components/NotificationBell";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateTime, formatPrice } from "@/lib/format";
import type {
  AiConversationDto,
  AiMessageResponse,
  AiSuggestedSlotDto,
  AppointmentDto,
} from "@/types/api";

interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestions?: AiSuggestedSlotDto[];
  usedFallback?: boolean;
}

const WELCOME: ChatEntry = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I'm the Appointly assistant. Ask me how anything here works, or tell me what you'd like to book and when.",
};

const STARTERS: Record<string, string[]> = {
  Customer: [
    "Find me a consultation this week",
    "How do I reschedule an appointment?",
    "What does Pending mean?",
  ],
  Provider: [
    "How do I block a day off?",
    "Why can't customers find me yet?",
    "When can I mark a visit completed?",
  ],
  Admin: [
    "How do I approve a provider?",
    "What can administrators do?",
    "How do reminders work?",
  ],
};

// App pages the assistant may mention, turned into links.
const PAGE_PATH = /(?<![\w/.])(\/(?:providers|provider|account|appointments|notifications|admin|register|login|forgot-password|privacy|terms)\b)(?![/\w-])/;

function withLinks(text: string) {
  return text.split(PAGE_PATH).map((part, i) =>
    i % 2 === 1 ? (
      <Link key={i} href={part} className="font-semibold underline underline-offset-2">
        {part}
      </Link>
    ) : (
      part
    )
  );
}

const slotId = (slot: AiSuggestedSlotDto) => `${slot.serviceId}-${slot.startAtUtc}`;

// The server stores only the text of a chat, so the option cards are kept in
// this browser, keyed by message, and survive a reload.
type SavedCards = Record<string, AiSuggestedSlotDto[]>;
const cardsKey = (conversationId: number) => `ab_ai_cards_${conversationId}`;

function readCards(conversationId: number): SavedCards {
  try {
    return JSON.parse(localStorage.getItem(cardsKey(conversationId)) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function saveCards(conversationId: number, messageId: number, cards: AiSuggestedSlotDto[]) {
  try {
    localStorage.setItem(
      cardsKey(conversationId),
      JSON.stringify({ ...readCards(conversationId), [messageId]: cards })
    );
  } catch {
    // Storage full or blocked: the cards still show until the page reloads.
  }
}

/**
 * The assistant conversation. `compact` fits it into the floating chat window;
 * both places continue the same saved conversation.
 */
export function AiChat({
  user,
  compact = false,
}: {
  user: { id: number; role: string };
  compact?: boolean;
}) {
  const userId = user.id;
  const canBook = user.role !== "Provider";
  const storageKey = `ab_ai_conversation_${userId}`;
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatEntry[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  // AiChat only renders after auth rehydration on the client, so reading
  // localStorage here cannot cause a server/client mismatch.
  const [loadingHistory, setLoadingHistory] = useState(() => {
    if (typeof window === "undefined") return false;
    const stored = localStorage.getItem(storageKey);
    const savedId = stored ? Number(stored) : NaN;
    return Number.isFinite(savedId) && savedId > 0;
  });
  const [bookingMsg, setBookingMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bookingSlot, setBookingSlot] = useState<string | null>(null);
  const [bookedSlots, setBookedSlots] = useState<ReadonlySet<string>>(new Set());
  const logRef = useRef<HTMLDivElement>(null);

  // Resume the last saved conversation for this account.
  useEffect(() => {
    let cancelled = false;
    const stored = localStorage.getItem(storageKey);
    const savedId = stored ? Number(stored) : NaN;

    if (!Number.isFinite(savedId) || savedId <= 0) {
      return;
    }

    (async () => {
      try {
        const conv = await apiFetch<AiConversationDto>(
          `/api/v1/ai/conversations/${savedId}`,
          { auth: true }
        );
        if (cancelled) return;
        const cards = readCards(conv.id);
        const now = Date.now();
        const restored: ChatEntry[] = conv.messages.map((m) => ({
          id: `hist-${m.id}`,
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content,
          // Times that have passed can no longer be booked.
          suggestions: cards[m.id]?.filter(
            (s) => !s.startAtUtc || new Date(s.startAtUtc).getTime() > now
          ),
        }));
        setConversationId(conv.id);
        setMessages([WELCOME, ...restored]);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
          localStorage.removeItem(storageKey);
          localStorage.removeItem(cardsKey(savedId));
        }
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  // Bring the newest message into view from its first line, so a long list of
  // options does not push the reply itself out of sight.
  useEffect(() => {
    const el = logRef.current;
    const latest = el?.querySelector("[data-latest]");
    if (!el || !latest) return;
    const top =
      el.scrollTop + latest.getBoundingClientRect().top - el.getBoundingClientRect().top;
    el.scrollTo({ top: sending ? el.scrollHeight : top, behavior: "smooth" });
  }, [messages, sending]);

  const handleNewChat = () => {
    localStorage.removeItem(storageKey);
    if (conversationId != null) localStorage.removeItem(cardsKey(conversationId));
    setConversationId(null);
    setMessages([WELCOME]);
    setError(null);
    setBookingMsg(null);
    setInput("");
  };

  const send = async (text: string) => {
    const userText = text.trim();
    if (!userText || sending) return;

    setInput("");
    setError(null);
    setBookingMsg(null);
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-u`, role: "user", content: userText },
    ]);
    setSending(true);

    try {
      const res = await apiFetch<AiMessageResponse>(
        "/api/v1/ai/assistant/message",
        {
          method: "POST",
          auth: true,
          body: JSON.stringify({
            conversationId,
            message: userText,
          }),
        }
      );

      setConversationId(res.conversationId);
      localStorage.setItem(storageKey, String(res.conversationId));
      if (res.suggestions.length > 0) {
        saveCards(res.conversationId, res.messageId, res.suggestions);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: "assistant",
          content: res.reply,
          suggestions: res.suggestions,
          usedFallback: res.usedFallback,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to reach AI assistant."
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(input);
  };

  const handleConfirmSuggestedSlot = async (slot: AiSuggestedSlotDto) => {
    if (!slot.startAtUtc || bookingSlot) return;
    setBookingSlot(slotId(slot));
    setError(null);
    setBookingMsg(null);
    try {
      const created = await apiFetch<AppointmentDto>("/api/v1/appointments", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          serviceId: slot.serviceId,
          startAtUtc: slot.startAtUtc,
          customerNote: "Booked via AI Receptionist",
        }),
      });
      setBookingMsg(
        `Request ${created.publicReference} for ${created.serviceNameSnapshot} sent. You'll be notified once the provider confirms.`
      );
      setBookedSlots((prev) => new Set(prev).add(slotId(slot)));
      notifyNotificationsChanged();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not book that slot."
      );
    } finally {
      setBookingSlot(null);
    }
  };

  return (
    <div className={compact ? "flex min-h-0 flex-1 flex-col gap-3 p-4" : "mx-auto max-w-3xl space-y-6 animate-fade-up"}>
      {compact ? (
        messages.length > 1 && (
          <button
            type="button"
            onClick={handleNewChat}
            className="self-end rounded-full border border-line-strong px-3 py-1 text-[11px] font-semibold text-body transition hover:bg-subtle"
          >
            New chat
          </button>
        )
      ) : (
        <div className="landing-card-shadow rounded-3xl border border-line bg-surface p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
                Powered by Gemini
              </p>
              <h1 className="mt-1 text-2xl font-semibold text-heading">
                Appointly Assistant
              </h1>
              {conversationId != null && (
                <p className="mt-1 text-[11px] text-accent">
                  Conversation #{conversationId} · saved to your account
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-tint px-3 py-1 text-xs font-semibold text-heading">
                You confirm every booking
              </span>
              <button
                type="button"
                onClick={handleNewChat}
                className="rounded-full border border-line-strong px-3 py-1.5 text-xs font-semibold text-body transition hover:bg-subtle"
              >
                New chat
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="animate-fade-in rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      {bookingMsg && (
        <div
          role="status"
          aria-live="polite"
          className="animate-pop rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {bookingMsg}{" "}
          <Link href="/appointments" className="font-semibold underline">
            View My Appointments →
          </Link>
        </div>
      )}

      {/* Chat Thread */}
      <div
        className={
          compact
            ? "flex min-h-0 flex-1 flex-col gap-3"
            : "landing-card-shadow space-y-4 rounded-3xl border border-line bg-surface p-6"
        }
      >
        <div
          ref={logRef}
          role="log"
          aria-live="polite"
          aria-label="Conversation with the AI assistant"
          className={`space-y-4 overflow-y-auto pr-1 ${compact ? "min-h-0 flex-1" : "max-h-[460px]"}`}
        >
          {loadingHistory && (
            <div className="skeleton h-10 w-2/3 rounded-2xl" aria-hidden="true" />
          )}

          {messages.map((m, index) => (
            <div
              key={m.id}
              data-latest={index === messages.length - 1 || undefined}
              className={`animate-fade-in flex flex-col ${
                m.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[85%] whitespace-pre-line break-words rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-primary text-white"
                    : "bg-subtle text-ink"
                }`}
              >
                {m.role === "assistant" ? withLinks(m.content) : m.content}
                {m.role === "assistant" && m.usedFallback && (
                  <p className="animate-fade-in mt-2 border-t border-line pt-2 text-[11px] italic text-faint">
                    The AI is unavailable right now, so this is a basic automatic
                    answer.
                  </p>
                )}
              </div>

              {m.suggestions && m.suggestions.length > 0 && (
                <div className={`mt-3 grid w-full gap-2.5 ${compact ? "" : "sm:grid-cols-2"}`}>
                  {m.suggestions.map((s, idx) => (
                    <div
                      key={`${s.serviceId}-${s.startAtUtc ?? idx}`}
                      className="rounded-2xl border border-mint bg-canvas p-3.5 text-xs"
                    >
                      <p className="font-semibold text-heading">
                        {s.serviceName || `Service #${s.serviceId}`}
                      </p>
                      <p className="text-body">
                        {s.providerDisplayName ||
                          `Provider #${s.providerProfileId}`}{" "}
                        · {s.durationMinutes} min
                        {s.price != null ? ` · ${formatPrice(s.price)}` : ""}
                      </p>
                      {s.startAtUtc ? (
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="font-medium text-accent">
                            {formatDateTime(s.startAtUtc, s.timeZoneId ?? undefined)}
                            {s.timeZoneId && (
                              <span className="block text-[10px] font-normal text-faint">
                                {s.timeZoneId.replaceAll("_", " ")} time
                              </span>
                            )}
                          </span>
                          {canBook && (<button
                            type="button"
                            onClick={() => handleConfirmSuggestedSlot(s)}
                            disabled={bookingSlot !== null || bookedSlots.has(slotId(s))}
                            className="rounded-full bg-primary px-3 py-1 font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                          >
                            {bookedSlots.has(slotId(s))
                              ? "✓ Requested"
                              : bookingSlot === slotId(s)
                                ? "Booking..."
                                : "Book"}
                          </button>)}
                        </div>
                      ) : (
                        <Link
                          href={`/providers/${s.providerProfileId}`}
                          className="mt-2 inline-block font-semibold text-heading underline"
                        >
                          Check available slots →
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="inline-block rounded-2xl bg-subtle px-4 py-2.5 text-xs text-accent">
              <span className="flex items-center gap-2">
                <span className="flex gap-1" aria-hidden="true">
                  {[0, 1, 2].map((n) => (
                    <span
                      key={n}
                      className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand"
                      style={{ animationDelay: `${n * 120}ms` }}
                    />
                  ))}
                </span>
                Thinking...
              </span>
            </div>
          )}
        </div>

        {messages.length === 1 && !loadingHistory && !sending && (
          <div className="flex flex-wrap gap-2">
            {(STARTERS[user.role] ?? STARTERS.Customer).map((starter) => (
              <button
                key={starter}
                type="button"
                onClick={() => void send(starter)}
                className="rounded-full border border-line-strong bg-canvas px-3.5 py-1.5 text-xs font-medium text-body transition hover:border-brand hover:bg-tint hover:text-heading"
              >
                {starter}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex gap-2 border-t border-line pt-4">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about Appointly or find a time..."
            aria-label="Message the AI assistant"
            maxLength={2000}
            className="ui-input min-w-0 flex-1 rounded-full px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="ui-btn-primary rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
