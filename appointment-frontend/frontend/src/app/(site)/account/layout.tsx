import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your account",
  description: "Your name, phone number and photo.",
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
