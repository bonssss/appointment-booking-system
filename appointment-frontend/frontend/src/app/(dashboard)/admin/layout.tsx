import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin dashboard",
  description: "Manage users, providers, reviews and categories.",
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
