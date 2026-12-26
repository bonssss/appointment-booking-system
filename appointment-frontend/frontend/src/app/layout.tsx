import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import "./motion.css";
import { AuthProvider } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { PointerGlow } from "@/components/PointerGlow";
import { Footer } from "@/components/Footer";
import { ChatWidget } from "@/components/ChatWidget";
import { CommandPalette } from "@/components/CommandPalette";
import { THEME_SCRIPT } from "@/lib/theme";

const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: {
    default: "Appointly — Appointment Scheduling That Works For You",
    template: "%s · Appointly",
  },
  description:
    "Discover service providers, check real-time availability, and book appointments with instant email reminders and AI slot discovery.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f9f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1714" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${manrope.variable}`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        {/* Applies the saved theme before first paint so dark mode never flashes. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <AuthProvider>
          <Suspense fallback={null}>
            <Navbar />
          </Suspense>
          <Suspense fallback={null}>{children}</Suspense>
          <Suspense fallback={null}>
            <Footer />
          </Suspense>
          <PointerGlow />
          <CommandPalette />
          <Suspense fallback={null}>
            <ChatWidget />
          </Suspense>
        </AuthProvider>
      </body>
    </html>
  );
}
