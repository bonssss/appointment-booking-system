import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { AskDemo } from "@/components/landing/AskDemo";
import { BookingDemo } from "@/components/landing/BookingDemo";
import { BellArt, ClocksArt, ConflictArt, StarsArt, WeekArt } from "@/components/landing/FeatureArt";

const CATEGORIES = ["Healthcare", "Dental", "Consulting", "Wellness", "Coaching", "Tutoring", "Beauty", "Legal"];

const ENDINGS = ["confirmed.", "on time.", "stress-free."];

const STEPS: { title: string; text: string; icon: IconName }[] = [
  { title: "Find the right person", text: "Search by name or service, compare ratings and prices.", icon: "search" },
  { title: "Pick an open time", text: "See live openings for each day, or jump to the next one.", icon: "calendar" },
  { title: "Get confirmed", text: "The provider accepts, you both get notified, and you can add it to your calendar.", icon: "check" },
];

const FEATURES: { title: string; text: string; art: ReactNode; className: string }[] = [
  {
    title: "The same time is never booked twice",
    text: "Two people can ask for one slot at the same moment. Only one gets it, and the other picks from what is still free.",
    art: <ConflictArt />,
    className: "lg:col-span-3",
  },
  {
    title: "Every time zone lines up",
    text: "Times always show in the provider's local time, so remote and in-person bookings mean the same hour to everyone.",
    art: <ClocksArt />,
    className: "lg:col-span-3",
  },
  {
    title: "Everyone stays informed",
    text: "Alerts in the app and by email when something changes, and a reminder before each confirmed visit.",
    art: <BellArt />,
    className: "lg:col-span-2",
  },
  {
    title: "Hours that fit your week",
    text: "Set weekly hours and split shifts, then block a morning or a whole holiday.",
    art: <WeekArt />,
    className: "lg:col-span-2",
  },
  {
    title: "Reviews you can trust",
    text: "Only customers who completed a visit can leave a rating.",
    art: <StarsArt />,
    className: "md:col-span-2 lg:col-span-2",
  },
];

export default function HomePage() {
  return (
    <div className="space-y-28 pb-8 sm:space-y-36">
      {/* Slow drifting light behind the hero, across the full window width. */}
      <div aria-hidden="true" className="aurora pointer-events-none absolute inset-x-0 top-0 -z-10 h-[960px] overflow-hidden">
        <span className="aurora-a" />
        <span className="aurora-b" />
        <span className="aurora-c" />
        <span className="hero-grid absolute inset-0 opacity-50" />
      </div>

      <section className="grid items-center gap-16 pt-8 lg:min-h-[640px] lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <h1 className="text-[2.75rem] font-semibold leading-[1.04] tracking-[-0.035em] text-heading sm:text-6xl lg:text-[4.5rem]">
            <span className="sr-only">Every booking, confirmed, on time and stress-free.</span>
            <span aria-hidden="true">
              <span className="word-mask"><span className="word-rise">Every</span></span>{" "}
              <span className="word-mask"><span className="word-rise" style={{ animationDelay: "90ms" }}>booking,</span></span>
              <span className="word-swap">
                {ENDINGS.map((word, i) => (
                  <span key={word} className="text-gradient" style={{ "--i": i } as CSSProperties}>{word}</span>
                ))}
              </span>
            </span>
          </h1>

          <div className="stagger mt-7 space-y-8">
            <p className="max-w-lg text-lg leading-relaxed text-body">
              Find a trusted professional, see the times that are really open, and
              book in seconds. No calls, no back-and-forth.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/providers" className="ui-btn-primary group inline-flex h-14 items-center gap-2.5 rounded-full px-8 text-base font-semibold">
                Find a provider
                <Icon name="arrow" className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link
                href="/register"
                className="inline-flex h-14 items-center rounded-full border border-line-strong bg-surface/70 px-7 text-base font-semibold text-heading backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-brand hover:shadow-md active:scale-[0.98]"
              >
                Offer your services
              </Link>
            </div>
          </div>
        </div>

        <div className="hero-card lg:col-span-6 lg:pl-6">
          <BookingDemo />
        </div>
      </section>

      {/* Endless strip; the second copy only fills the loop. */}
      <section aria-label="Popular categories" className="marquee -mx-4 sm:-mx-6">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex shrink-0 items-center">
              {CATEGORIES.map((category) => (
                <li key={category} className="flex items-center text-2xl font-semibold tracking-tight text-heading/70 sm:text-3xl">
                  <span className="px-7">{category}</span>
                  <Icon name="spark" className="h-5 w-5 text-brand" />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </section>

      <section>
        <h2 className="reveal max-w-xl text-3xl font-semibold tracking-tight text-balance text-heading sm:text-5xl">
          Booked in three steps
        </h2>
        <ol className="steps relative mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
          <span aria-hidden="true" className="steps-line" />
          {STEPS.map((step, i) => (
            <li key={step.title} className="reveal relative flex gap-5 md:block" style={{ "--shift": `${i * 7}%` } as CSSProperties}>
              <span className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-heading">
                <Icon name={step.icon} className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-xl font-semibold text-heading md:mt-6">{step.title}</h3>
                <p className="mt-2 max-w-xs text-base leading-relaxed text-body">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="reveal max-w-2xl text-3xl font-semibold tracking-tight text-balance text-heading sm:text-5xl">
          The details are handled for you
        </h2>
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-6">
          {FEATURES.map((feature) => (
            <div key={feature.title} className={`reveal ${feature.className}`}>
              <article className="glow tilt h-full overflow-hidden rounded-[28px] border border-line bg-surface">
                <div aria-hidden="true" className="h-48 bg-subtle p-6">{feature.art}</div>
                <div className="p-6">
                  <h3 className="text-xl font-semibold tracking-tight text-heading">{feature.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-body">{feature.text}</p>
                </div>
              </article>
            </div>
          ))}
        </div>
      </section>

      <AskDemo />

      <section className="cta reveal relative overflow-hidden rounded-[36px] bg-panel px-6 py-20 text-center text-white sm:px-12 sm:py-24">
        <div aria-hidden="true" className="aurora pointer-events-none absolute inset-0 opacity-60">
          <span className="aurora-a" />
          <span className="aurora-c" />
        </div>
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">Your next appointment is a minute away</h2>
          <p className="mx-auto mt-5 max-w-lg text-base leading-relaxed text-on-panel sm:text-lg">
            Create an account to book, or open a provider workspace and publish
            your services.
          </p>
          <Link
            href="/register"
            className="group mt-9 inline-flex h-14 items-center gap-2.5 rounded-full bg-white px-8 text-base font-semibold text-[#1f332c] transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl active:scale-[0.98]"
          >
            Create your account
            <Icon name="arrow" className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>
      </section>
    </div>
  );
}
