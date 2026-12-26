import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Get a link to choose a new Appointly password.",
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
