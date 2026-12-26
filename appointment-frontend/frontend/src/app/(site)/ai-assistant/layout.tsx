import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI assistant",
  description: "Ask how Appointly works, or have it find an open time.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
