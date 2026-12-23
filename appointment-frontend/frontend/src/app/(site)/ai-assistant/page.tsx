"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import type {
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

export default function AiAssistantPage() {
  const { user } = useAuth();
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! Tell me what service you're looking for and your preferred date—I'll search active providers and available slots for you.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [bookingMsg, setBookingMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;

    const userText = input.trim();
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

  const handleConfirmSuggestedSlot = async (slot: AiSuggestedSlotDto) => {
    if (!slot.startAtUtc) return;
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
        `Confirmed booking ${created.publicReference} for ${created.serviceNameSnapshot}!`
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not book that slot."
      );
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#eee7e4] bg-white p-10 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#705a49]">
          AI Receptionist
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-[#322214]">
          Sign in to chat with the AI Assistant
        </h1>
        <p className="mt-2 text-sm text-[#4e453e]">
          Our Gemini-powered assistant searches live provider schedules and lets
          you confirm slots safely.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-full bg-[#322214] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-up">
      <div className="landing-card-shadow rounded-3xl border border-[#eee7e4] bg-white p-7">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#705a49]">
              Powered by Gemini
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-[#322214]">
              AI Appointment Receptionist
            </h1>
          </div>
          <span className="rounded-full bg-[#eadfd5] px-3 py-1 text-xs font-semibold text-[#322214]">
            Confirmation-Safe
          </span>
        </div>
      </div>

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
      <div className="landing-card-shadow space-y-4 rounded-3xl border border-[#eee7e4] bg-white p-6">
        <div
          role="log"
          aria-live="polite"
          aria-label="Conversation with the AI assistant"
          className="max-h-[460px] space-y-4 overflow-y-auto pr-1"
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${
                m.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#322214] text-white"
                    : "bg-[#f9f2ef] text-[#1e1b1a]"
                }`}
              >
                {m.content}
                {m.role === "assistant" && m.usedFallback && (
                  <p className="animate-fade-in mt-2 border-t border-[#e6ddd6] pt-2 text-[11px] italic text-[#8a7a6b]">
                    Used keyword search fallback — live AI search was
                    unavailable.
                  </p>
                )}
              </div>

              {m.suggestions && m.suggestions.length > 0 && (
                <div className="mt-3 grid w-full gap-2.5 sm:grid-cols-2">
                  {m.suggestions.map((s, idx) => (
                    <div
                      key={`${s.serviceId}-${s.startAtUtc ?? idx}`}
                      className="rounded-2xl border border-[#dec1ac] bg-[#fff8f5] p-3.5 text-xs"
                    >
                      <p className="font-semibold text-[#322214]">
                        {s.serviceName || `Service #${s.serviceId}`}
                      </p>
                      <p className="text-[#4e453e]">
                        {s.providerDisplayName ||
                          `Provider #${s.providerProfileId}`}{" "}
                        · {s.durationMinutes} min
                        {s.price != null ? ` · $${s.price}` : ""}
                      </p>
                      {s.startAtUtc ? (
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="font-medium text-[#705a49]">
                            {new Date(s.startAtUtc).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleConfirmSuggestedSlot(s)}
                            className="rounded-full bg-[#322214] px-3 py-1 font-semibold text-white hover:bg-[#4a3728]"
                          >
                            Book
                          </button>
                        </div>
                      ) : (
                        <Link
                          href={`/providers/${s.providerProfileId}`}
                          className="mt-2 inline-block font-semibold text-[#322214] underline"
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
            <div className="inline-block rounded-2xl bg-[#f9f2ef] px-4 py-2.5 text-xs text-[#705a49]">
              Searching live schedules...
            </div>
          )}
        </div>

        <form onSubmit={handleSend} className="flex gap-2 border-t border-[#eee7e4] pt-4">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. Find a consultation tomorrow morning..."
            aria-label="Message the AI assistant"
            className="flex-1 rounded-full border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm focus:border-[#322214] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="rounded-full bg-[#322214] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4a3728] disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
