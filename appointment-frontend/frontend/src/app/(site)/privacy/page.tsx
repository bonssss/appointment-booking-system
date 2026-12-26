import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Appointly stores about you, why, and who can see it.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="December 26, 2026"
      intro="This page explains what Appointly stores about you, what it is used for and who can see it."
      sections={[
        {
          heading: "What we store",
          body: (
            <ul>
              <li>Your account: name, email address, and your phone number and photo if you add them. Your password is stored only in a scrambled form that we cannot read.</li>
              <li>Your appointments: the service, provider, time, price, status and any note you write.</li>
              <li>Reviews you publish, notifications we send you, and your conversations with the assistant.</li>
              <li>For providers: the public profile, services, working hours and blocked times.</li>
              <li>A record of changes made by administrators, such as suspending an account.</li>
            </ul>
          ),
        },
        {
          heading: "What we use it for",
          body: <p>To run your bookings: showing open times, passing requests between customers and providers, sending updates and reminders, and keeping accounts secure. We do not sell your data or show advertising.</p>,
        },
        {
          heading: "Who can see it",
          body: (
            <ul>
              <li>The provider you book with sees your name, photo, appointment details and note.</li>
              <li>Everyone can see provider profiles, and reviews with the name and photo of the person who wrote them.</li>
              <li>Administrators can see account details and reviews in order to run the service.</li>
            </ul>
          ),
        },
        {
          heading: "Services we rely on",
          body: (
            <ul>
              <li>Google Gemini answers messages you send to the assistant, so please don&apos;t share sensitive details there.</li>
              <li>Google handles sign-in if you choose &quot;Continue with Google&quot;.</li>
              <li>Cloudinary stores uploaded images. We remove hidden photo details, such as location.</li>
              <li>An email provider delivers our messages to you.</li>
            </ul>
          ),
        },
        {
          heading: "On your device",
          body: <p>Appointly keeps you signed in and remembers your theme and recent chat using your browser&apos;s storage. Signing out ends your session on that device.</p>,
        },
        {
          heading: "Your choices",
          body: (
            <p>
              You can change your name, phone number and photo on your account page. To get a copy of your data, or to have
              your account deleted, contact <Contact />.
            </p>
          ),
        },
      ]}
    />
  );
}
