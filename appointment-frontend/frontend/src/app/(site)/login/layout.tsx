import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Appointly to manage your appointments.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
