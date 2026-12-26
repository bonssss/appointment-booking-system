import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Updates about your appointments.",
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
