import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Provider dashboard",
  description: "Manage your bookings, services and hours.",
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
