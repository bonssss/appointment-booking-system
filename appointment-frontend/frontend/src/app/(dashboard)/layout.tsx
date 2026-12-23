import type { ReactNode } from "react";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <main className="w-full flex-1 px-2 pt-20 pb-4 sm:px-5 sm:pt-24 sm:pb-8">
      {children}
    </main>
  );
}
