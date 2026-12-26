import Link from "next/link";
import { HeroSchedule } from "@/components/HeroSchedule";
import { Icon, type IconName } from "@/components/Icon";

const CATEGORIES = [
  "Healthcare",
  "Dental",
  "Consulting",
  "Wellness",
  "Coaching",
  "Tutoring",
  "Beauty",
  "Legal",
];

const FEATURES: {
  title: string;
  description: string;
  icon: IconName;
  pill: string;
  isNew: boolean;
}[] = [
  {
    title: "Local time, every time",
    description:
      "Every open slot renders in the provider's time zone and persists safely in UTC, so remote and local bookings always line up.",
    icon: "clock",
    pill: "Automatic time-zone sync",
    isNew: false,
  },
  {
    title: "Updates and reminders",
    description:
      "Email and in-app alerts keep both sides informed whenever a booking changes, plus a reminder before every confirmed visit.",
    icon: "bell",
    pill: "Email + in-app included",
    isNew: false,
  },
  {
    title: "Conversational slot finder",
    description:
      "Describe the service and day you want in plain English. Our Gemini assistant finds real open times and waits for your confirmation.",
    icon: "chat",
    pill: "You stay in control",
    isNew: true,
  },
  {
    title: "Zero double-bookings",
    description:
      "Transactional locks and database-level overlap protection ensure the same time slot can never be reserved twice.",
    icon: "shield",
    pill: "Built-in conflict guard",
    isNew: false,
  },
  {
    title: "Flexible schedules & blocks",
    description:
      "Set recurring weekly hours, split shifts, and one-off breaks or days off without disrupting existing reservations.",
    icon: "calendar",
    pill: "Total calendar control",
    isNew: false,
  },
  {
    title: "Verified client feedback",
    description:
      "Reviews open only after an appointment is marked completed, keeping provider ratings honest and trustworthy.",
    icon: "users",
    pill: "Completed visits only",
    isNew: false,
  },
];

export default function HomePage() {
  return (
    <div className="space-y-20 pb-8">
      {/* Hero Section */}
      <section className="relative grid items-center gap-12 pt-4 lg:grid-cols-12">
        <div aria-hidden="true" className="hero-grid pointer-events-none absolute -inset-x-4 -top-16 bottom-0 -z-10 opacity-60" />
        <div
          aria-hidden="true"
          className="animate-glow pointer-events-none absolute -top-12 right-0 -z-10 h-[420px] w-[420px] rounded-full bg-radial from-mint/45 via-tint/35 to-transparent blur-3xl"
        />

        {/* Left Column */}
        <div className="stagger space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-line-strong/60 bg-surface px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-body shadow-sm">
            <span className="h-2 w-2 rounded-full bg-primary" />
            Smart Scheduling · Powered by AI
          </div>

          <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight text-heading sm:text-5xl lg:text-[4rem]">
            Every booking, <span className="text-gradient">calm</span> and right on time.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-body sm:text-lg">
            One platform to find trusted professionals, see live open slots, and
            confirm appointments without back-and-forth emails or double-books.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/providers"
              className="ui-btn-primary inline-flex h-13 items-center gap-2 rounded-full px-7 text-sm font-semibold"
            >
              <span>Explore Providers</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/login"
              className="inline-flex h-13 items-center rounded-full border border-line-strong bg-surface px-6 text-sm font-semibold text-heading transition-all duration-200 hover:-translate-y-0.5 hover:bg-subtle hover:shadow-md active:scale-[0.98]"
            >
              Sign In
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-faint">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-tint text-[10px] text-heading">
                ✓
              </span>
              Live open slots
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-tint text-[10px] text-heading">
                ✓
              </span>
              Automated reminders
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-tint text-[10px] text-heading">
                ✓
              </span>
              Conflict-free calendar
            </span>
          </div>
        </div>

        {/* Right Column: Day Schedule Card */}
        <div className="animate-fade-up relative lg:col-span-6" style={{ animationDelay: "120ms" }}>
          {/* Floating top-left badge */}
          <div className="landing-card-shadow animate-float-slow absolute -top-10 left-2 z-10 hidden items-center gap-2.5 rounded-2xl border border-line-strong/50 bg-surface px-3.5 py-2.5 sm:flex">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs text-white">
              ✓
            </span>
            <div>
              <p className="text-xs font-semibold text-ink">
                Confirmation delivered
              </p>
              <p className="text-[11px] text-accent">Sent to both parties</p>
            </div>
          </div>

          <HeroSchedule />

          {/* Floating bottom-right badge */}
          <div className="landing-card-shadow animate-float-delayed absolute -bottom-4 right-4 z-10 hidden items-center gap-2 rounded-full bg-panel px-4 py-2 text-xs font-semibold text-white sm:flex">
            <span className="h-2 w-2 rounded-full bg-mint" />
            Slot reserved · 14:00
          </div>
        </div>
      </section>

      {/* Category Strip */}
      <section className="-mx-4 bg-subtle py-7 sm:-mx-6">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">
            Built for teams and solo practitioners
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-body">
            {CATEGORIES.map((cat, idx) => (
              <span key={cat} className="inline-flex items-center gap-6">
                <span className="rounded-full px-2 py-0.5 transition-colors duration-200 hover:bg-tint hover:text-heading">
                  {cat}
                </span>
                {idx < CATEGORIES.length - 1 && (
                  <span className="text-mint" aria-hidden="true">
                    ✦
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Features Bento Grid */}
      <section className="reveal space-y-10">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">
            Why Appointly
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-heading sm:text-4xl">
            Quietly reliable scheduling
          </h2>
          <p className="mt-3 text-base text-body">
            Thoughtful defaults that keep calendars accurate and clients informed.
          </p>
        </div>

        <div className="stagger grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => (
            <div
              key={feat.title}
              className="ui-card flex flex-col justify-between rounded-3xl p-6 hover:border-mint"
            >
              <div>
                <div className="flex items-center justify-between rounded-2xl bg-subtle px-4 py-5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-tint text-sm font-bold text-heading">
                    <Icon name={feat.icon} className="h-5 w-5" />
                  </span>
                  {feat.isNew && (
                    <span className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                      NEW
                    </span>
                  )}
                </div>

                <h3 className="mt-5 text-lg font-semibold text-ink">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-body">
                  {feat.description}
                </p>
              </div>

              <div className="mt-5">
                <span className="inline-block rounded-full bg-tint px-3 py-1 text-xs font-semibold text-heading">
                  {feat.pill}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* AI Concierge Banner */}
      <section className="reveal landing-card-shadow flex flex-col items-start justify-between gap-6 rounded-3xl border border-line bg-surface p-7 md:flex-row md:items-center">
        <div className="flex items-center gap-5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-tint text-heading">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-6 w-6"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
              />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
              AI Concierge
            </p>
            <h3 className="mt-1 text-lg font-semibold text-ink">
              Tell us what you need and we&apos;ll find the earliest opening.
            </h3>
            <span className="mt-1.5 inline-block rounded-full bg-sunken px-3 py-0.5 text-xs font-medium text-body">
              Live search · always free · confirmation required
            </span>
          </div>
        </div>

        <Link
          href="/ai-assistant"
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line-strong bg-canvas px-5 py-2.5 text-sm font-semibold text-heading transition-all duration-200 hover:-translate-y-0.5 hover:bg-tint hover:shadow-md"
        >
          Open AI Assistant →
        </Link>
      </section>

      {/* Deep Slate Final CTA */}
      <section className="relative overflow-hidden rounded-3xl bg-panel px-6 py-14 text-center text-white shadow-xl sm:px-12">
        <div
          aria-hidden="true"
          className="animate-glow pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-radial from-mint/20 to-transparent blur-2xl"
        />
        <div className="relative mx-auto max-w-xl space-y-5">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Make scheduling the easiest part of your day.
          </h2>
          <p className="text-sm leading-relaxed text-on-panel sm:text-base">
            Join as a customer to reserve appointments in seconds, or open your
            provider workspace to publish services and working hours.
          </p>
          <div className="pt-2">
            <Link
              href="/register"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-panel transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.98]"
            >
              <span>Create Free Account</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-3 text-xs text-on-panel-soft">
            <span>✓ Ready in minutes</span>
            <span>✓ Dedicated portals</span>
            <span>✓ Real-time alerts</span>
          </div>
        </div>
      </section>
    </div>
  );
}
