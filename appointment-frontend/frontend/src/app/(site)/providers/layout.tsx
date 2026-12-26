import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Find a provider",
  description: "Browse service providers, compare ratings and see open times.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
