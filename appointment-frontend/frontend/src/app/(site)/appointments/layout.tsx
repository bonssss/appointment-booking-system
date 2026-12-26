import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My appointments",
  description: "Your upcoming and past appointments.",
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
