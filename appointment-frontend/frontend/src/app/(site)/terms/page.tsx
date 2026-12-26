import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The rules for using Appointly as a customer or a provider.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      updated="December 26, 2026"
      intro="Appointly connects customers with independent service providers. By using it, you agree to these terms."
      sections={[
        {
          heading: "Your account",
          body: <p>Give correct details, keep your password to yourself, and use the account only for yourself or your own business. You are responsible for what happens through it.</p>,
        },
        {
          heading: "Bookings",
          body: (
            <ul>
              <li>A booking is a request until the provider confirms it.</li>
              <li>Providers may set a cancellation notice. After it, a confirmed appointment can only be changed by contacting the provider.</li>
              <li>If you can&apos;t attend, cancel or move the appointment as early as you can.</li>
            </ul>
          ),
        },
        {
          heading: "Services and payment",
          body: <p>Providers are responsible for the services they offer, their prices and the information on their profile. Appointly does not take payments; you pay the provider directly.</p>,
        },
        {
          heading: "Reviews",
          body: <p>Review only visits you attended, and keep it honest and respectful. We may hide reviews that are insulting, misleading or reveal private information.</p>,
        },
        {
          heading: "Fair use",
          body: <p>Don&apos;t make fake bookings, harass others, try to reach data that isn&apos;t yours or disrupt the service. We may suspend accounts that do.</p>,
        },
        {
          heading: "The assistant",
          body: <p>The AI assistant can make mistakes. Check important details on the provider&apos;s page before you rely on them.</p>,
        },
        {
          heading: "Changes and questions",
          body: (
            <p>
              We may update these terms; the date above shows the latest version. For questions, contact <Contact />.
            </p>
          ),
        },
      ]}
    />
  );
}
