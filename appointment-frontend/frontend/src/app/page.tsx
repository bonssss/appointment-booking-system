import Link from "next/link";

const DAYS = [
  { label: "Fri", num: "18", active: false },
  { label: "Sat", num: "19", active: false },
  { label: "Sun", num: "20", active: false },
  { label: "Mon", num: "21", active: true },
  { label: "Tue", num: "22", active: false },
  { label: "Wed", num: "23", active: false },
  { label: "Thu", num: "24", active: false },
];

const SCHEDULE_ITEMS = [
  {
    time: "07:06",
    title: "Consultation · 30 min",
    client: "Maya Lin",
    badge: "Confirmed",
    highlight: false,
    isNew: false,
  },
  {
    time: "08:06",
    title: "Wellness Session · 45 min",
    client: "Daniel Brooks",
    badge: "Confirmed",
    highlight: false,
    isNew: false,
  },
  {
    time: "09:06",
    title: "Skin Care · 60 min",
    client: "Sofia Patel",
    badge: "Confirmed",
    highlight: false,
    isNew: false,
  },
  {
    time: "10:06",
    title: "Follow-Up · 30 min",
    client: "Liam Carter",
    badge: "NEW",
    highlight: true,
    isNew: true,
  },
];

const CATEGORIES = [
  "Clinics",
  "Salons",
  "Consultants",
  "Wellness",
  "Tutors",
  "Repair Services",
  "Skin Care",
  "Coaching",
];

const FEATURES = [
  {
    title: "Time-zone-aware slots",
    description:
      "Availability is calculated in each provider's local time zone while storing every reservation safely in UTC.",
    pill: "Zero time-zone confusion",
    isNew: false,
  },
  {
    title: "Email & in-app alerts",
    description:
      "Customers and providers receive instant SMTP email and in-app notifications on bookings, confirmations, and reschedules.",
    pill: "Automated notifications included",
    isNew: false,
  },
  {
    title: "AI slot discovery",
    description:
      "Ask in plain language for a service and date. Gemini searches live availability without bypassing booking rules.",
    pill: "Confirmation always stays with you",
    isNew: true,
  },
  {
    title: "Conflict-free engine",
    description:
      "Database-level overlap exclusion and transactional locks guarantee two customers never book the same slot.",
    pill: "409 Conflict protection",
    isNew: false,
  },
  {
    title: "Weekly hours & blocks",
    description:
      "Providers configure recurring weekly windows and one-off blocked periods in seconds.",
    pill: "Full schedule control",
    isNew: false,
  },
  {
    title: "Verified reviews",
    description:
      "Customers can rate and review providers only after an appointment is marked completed.",
    pill: "Authentic ratings",
    isNew: false,
  },
];

export default function HomePage() {
  return (
    <div className="space-y-20 pb-8">
      {/* Hero Section */}
      <section className="relative grid items-center gap-12 pt-4 lg:grid-cols-12">
        <div
          aria-hidden="true"
          className="animate-glow pointer-events-none absolute -top-12 right-0 -z-10 h-[420px] w-[420px] rounded-full bg-radial from-[#dec1ac]/45 via-[#eadfd5]/35 to-transparent blur-3xl"
        />

        {/* Left Column */}
        <div className="stagger space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#d2c4bb]/60 bg-white px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4e453e] shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#322214]" />
            Now with Gemini AI Assistant
          </div>

          <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight text-[#322214] sm:text-5xl lg:text-[4rem]">
            Appointment scheduling that works for you
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[#4e453e] sm:text-lg">
            Discover verified providers, view real-time availability, and book
            without conflicts—with automatic email reminders and AI slot
            discovery built in.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/providers"
              className="landing-glass-button inline-flex h-13 items-center gap-2 rounded-full px-7 text-sm font-semibold text-[#322214] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-xl active:scale-[0.98]"
            >
              <span>Browse Providers</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/login"
              className="inline-flex h-13 items-center rounded-full border border-[#d2c4bb] bg-white px-6 text-sm font-semibold text-[#322214] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#f9f2ef] hover:shadow-md active:scale-[0.98]"
            >
              Sign In
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-[#5f5e5b]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#eadfd5] text-[10px] text-[#322214]">
                ✓
              </span>
              Real-time availability
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#eadfd5] text-[10px] text-[#322214]">
                ✓
              </span>
              Instant email alerts
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#eadfd5] text-[10px] text-[#322214]">
                ✓
              </span>
              Zero double-booking
            </span>
          </div>
        </div>

        {/* Right Column: Day Schedule Card */}
        <div className="animate-fade-up relative lg:col-span-6" style={{ animationDelay: "120ms" }}>
          {/* Floating top-left badge */}
          <div className="landing-card-shadow animate-float-slow absolute -top-4 left-2 z-10 hidden items-center gap-2.5 rounded-2xl border border-[#d2c4bb]/50 bg-white px-3.5 py-2.5 sm:flex">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#322214] text-xs text-white">
              ✓
            </span>
            <div>
              <p className="text-xs font-semibold text-[#1e1b1a]">
                Email reminder sent
              </p>
              <p className="text-[11px] text-[#705a49]">Confirmed via SMTP</p>
            </div>
          </div>

          <div className="landing-card-shadow rounded-3xl border border-[#d2c4bb]/50 bg-white p-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#705a49]">
                <span className="h-2 w-2 rounded-full bg-[#322214]" />
                Today · Dec 21
              </div>
              <span className="rounded-full bg-[#f3ecea] px-2.5 py-1 text-xs font-semibold text-[#322214]">
                08:36
              </span>
            </div>

            {/* 7-day strip */}
            <div className="mt-5 grid grid-cols-7 gap-1.5 text-center">
              {DAYS.map((d) => (
                <div
                  key={d.num}
                  className={`flex flex-col items-center rounded-2xl py-2 ${
                    d.active
                      ? "bg-[#322214] text-white"
                      : "bg-[#f9f2ef] text-[#4e453e]"
                  }`}
                >
                  <span className="text-[10px] font-medium opacity-75">
                    {d.label}
                  </span>
                  <span className="mt-0.5 text-sm font-semibold">{d.num}</span>
                </div>
              ))}
            </div>

            {/* Current time divider */}
            <div className="my-4 flex items-center gap-2">
              <span className="text-[11px] font-semibold text-[#705a49]">
                08:36
              </span>
              <div className="h-px flex-1 bg-[#dec1ac]" />
            </div>

            {/* Appointment list */}
            <div className="space-y-2.5">
              {SCHEDULE_ITEMS.map((item) => (
                <div
                  key={item.time}
                  className={`flex items-center justify-between rounded-2xl px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                    item.highlight
                      ? "bg-[#eadfd5] ring-1 ring-[#dec1ac]"
                      : "border border-[#eee7e4] bg-[#fff8f5] hover:border-[#d2c4bb]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-[#705a49]">
                      {item.time}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#1e1b1a]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#4e453e]">{item.client}</p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      item.isNew
                        ? "bg-[#322214] text-white"
                        : "bg-[#eadfd5] text-[#322214]"
                    }`}
                  >
                    {item.isNew ? "NEW" : `✓ ${item.badge}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Floating bottom-right badge */}
          <div className="landing-card-shadow animate-float-delayed absolute -bottom-4 right-4 z-10 hidden items-center gap-2 rounded-full bg-[#322214] px-4 py-2 text-xs font-semibold text-white sm:flex">
            <span className="h-2 w-2 rounded-full bg-[#dec1ac]" />
            New booking · 10:06
          </div>
        </div>
      </section>

      {/* Category Strip */}
      <section className="-mx-4 bg-[#f9f2ef] py-7 sm:-mx-6">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#705a49]">
            Made for appointment-based businesses
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-[#4e453e]">
            {CATEGORIES.map((cat, idx) => (
              <span key={cat} className="inline-flex items-center gap-6">
                <span className="rounded-full px-2 py-0.5 transition-colors duration-200 hover:bg-[#eadfd5] hover:text-[#322214]">
                  {cat}
                </span>
                {idx < CATEGORIES.length - 1 && (
                  <span className="text-[#dec1ac]" aria-hidden="true">
                    ✦
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Features Bento Grid */}
      <section className="space-y-10">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#705a49]">
            Features
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#322214] sm:text-4xl">
            Everything you need to grow
          </h2>
          <p className="mt-3 text-base text-[#4e453e]">
            Built for speed, simplicity, and conflict-free scheduling.
          </p>
        </div>

        <div className="stagger grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat, index) => (
            <div
              key={feat.title}
              className="ui-card flex flex-col justify-between rounded-3xl p-6 hover:border-[#dec1ac]"
            >
              <div>
                <div className="flex items-center justify-between rounded-2xl bg-[#f9f2ef] px-4 py-5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#eadfd5] text-sm font-bold text-[#322214]">
                    0{index + 1}
                  </span>
                  {feat.isNew && (
                    <span className="rounded-full bg-[#322214] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                      NEW
                    </span>
                  )}
                </div>

                <h3 className="mt-5 text-lg font-semibold text-[#1e1b1a]">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4e453e]">
                  {feat.description}
                </p>
              </div>

              <div className="mt-5">
                <span className="inline-block rounded-full bg-[#eadfd5] px-3 py-1 text-xs font-semibold text-[#322214]">
                  {feat.pill}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* AI Receptionist Help Banner (inspired by Personal Help Banner) */}
      <section className="landing-card-shadow flex flex-col items-start justify-between gap-6 rounded-3xl border border-[#eee7e4] bg-white p-7 md:flex-row md:items-center">
        <div className="flex items-center gap-5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#eadfd5] text-[#322214]">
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
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#705a49]">
              AI Receptionist
            </p>
            <h3 className="mt-1 text-lg font-semibold text-[#1e1b1a]">
              Not sure which service or time fits best?
            </h3>
            <span className="mt-1.5 inline-block rounded-full bg-[#f3ecea] px-3 py-0.5 text-xs font-medium text-[#4e453e]">
              24/7 · instant · zero conflicts
            </span>
          </div>
        </div>

        <Link
          href="/ai-assistant"
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#d2c4bb] bg-[#fff8f5] px-5 py-2.5 text-sm font-semibold text-[#322214] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#eadfd5] hover:shadow-md"
        >
          Ask AI Assistant →
        </Link>
      </section>

      {/* Dark Espresso Final CTA */}
      <section className="relative overflow-hidden rounded-3xl bg-[#322214] px-6 py-14 text-center text-white shadow-xl sm:px-12">
        <div
          aria-hidden="true"
          className="animate-glow pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-radial from-[#dec1ac]/20 to-transparent blur-2xl"
        />
        <div className="relative mx-auto max-w-xl space-y-5">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Ready to save time?
          </h2>
          <p className="text-sm leading-relaxed text-[#eadfd5] sm:text-base">
            Create an account to book services in seconds, or set up your
            provider profile and publish your weekly availability.
          </p>
          <div className="pt-2">
            <Link
              href="/register"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-[#fff8f5] px-7 text-sm font-semibold text-[#322214] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#eadfd5] hover:shadow-xl active:scale-[0.98]"
            >
              <span>Get Started for Free</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-3 text-xs text-[#dec1ac]">
            <span>✓ Instant setup</span>
            <span>✓ Role-based portals</span>
            <span>✓ Email &amp; in-app alerts</span>
          </div>
        </div>
      </section>
    </div>
  );
}
