import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Join Appointly as a customer or a service provider.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
