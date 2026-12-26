"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useOnScreen, useReducedMotion } from "@/lib/motion";

const EXAMPLES = [
  {
    label: "Find a time",
    question: "Any physio opening tomorrow morning?",
    answer: "Yes, three times are open tomorrow morning. Press one to request it.",
    chips: ["09:00", "10:00", "11:00"],
  },
  {
    label: "Ask how it works",
    question: "How do I move my appointment?",
    answer: "Open My Appointments, press Reschedule and choose a new time. The provider confirms it again.",
    chips: ["My Appointments"],
  },
  {
    label: "Check a price",
    question: "How much is a dental checkup?",
    answer: "I look up the live price and open times with each provider, so you can compare before booking.",
    chips: ["Compare providers"],
  },
];

/** Types an example question, then shows the kind of reply the assistant gives. */
export function AskDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const onScreen = useOnScreen(ref, 0.4);
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [typed, setTyped] = useState(0);
  const { question, answer, chips } = EXAMPLES[active];
  const count = reduced ? question.length : typed;
  const done = count >= question.length;

  useEffect(() => {
    if (reduced || !onScreen || done) return;
    const id = setTimeout(() => setTyped((n) => n + 1), typed === 0 ? 350 : 34);
    return () => clearTimeout(id);
  }, [typed, done, onScreen, reduced]);

  return (
    <section ref={ref} className="reveal grid items-center gap-10 overflow-hidden rounded-[32px] border border-line bg-surface p-6 sm:p-10 lg:grid-cols-2">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-balance text-heading sm:text-4xl">
          Or just ask for what you need
        </h2>
        <p className="mt-3 max-w-md text-base leading-relaxed text-body">
          The assistant answers questions about Appointly and searches real open
          times. Nothing is booked until you press the button.
        </p>
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Example questions">
          {EXAMPLES.map((example, i) => (
            <button
              key={example.label}
              type="button"
              aria-pressed={i === active}
              onClick={() => {
                setActive(i);
                setTyped(0);
              }}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-all duration-300 active:scale-95 ${
                i === active ? "bg-primary text-white shadow-md" : "bg-subtle text-body hover:bg-tint hover:text-heading"
              }`}
            >
              {example.label}
            </button>
          ))}
        </div>
        <Link href="/ai-assistant" className="group mt-7 inline-flex items-center gap-2 text-sm font-semibold text-heading">
          <span className="underline decoration-mint decoration-2 underline-offset-4">Open the assistant</span>
          <Icon name="arrow" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
        </Link>
      </div>

      <div className="relative min-h-72 rounded-3xl bg-subtle p-5">
        <p className="sr-only">{`Example. Question: ${question} Answer: ${answer}`}</p>
        <div aria-hidden="true" className="flex h-full flex-col gap-4">
          <p className="ml-auto min-h-11 max-w-[85%] rounded-3xl rounded-br-md bg-primary px-4 py-3 text-sm text-white">
            {question.slice(0, count)}
            {!done && <span className="caret" />}
          </p>
          {done && (
            <div key={active} className="flex items-start gap-3">
              <span className="animate-pop flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-accent">
                <Icon name="spark" className="spin-in h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="animate-slide-up rounded-3xl rounded-tl-md bg-surface px-4 py-3 text-sm leading-relaxed text-ink" style={{ animationDelay: "250ms" }}>
                  {answer}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {chips.map((chip, i) => (
                    <span
                      key={chip}
                      className="toast-in rounded-full border border-mint bg-canvas px-4 py-1.5 text-sm font-semibold text-heading"
                      style={{ animationDelay: `${650 + i * 110}ms` }}
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
