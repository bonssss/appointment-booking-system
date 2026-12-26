import type { Metadata } from "next";
import type { ProviderProfileDto } from "@/types/api";

// Inside Docker the server reaches the API at a different address than browsers do.
const API_URL = (
  process.env.API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5036"
).replace(/\/$/, "");

/** Gives search results and shared links the provider's own name, text and photo. */
export async function generateMetadata({ params }: LayoutProps<"/providers/[id]">): Promise<Metadata> {
  const { id } = await params;
  // "absolute" because the "· Appointly" ending is not passed on through the /providers layout.
  const fallback: Metadata = { title: { absolute: "Book an appointment · Appointly" } };
  if (!/^\d+$/.test(id)) return fallback;
  try {
    const response = await fetch(`${API_URL}/api/v1/providers/${id}`, { signal: AbortSignal.timeout(2000) });
    if (!response.ok) return fallback;
    const provider: ProviderProfileDto = await response.json();
    const title = `Book ${provider.displayName}`;
    const description =
      provider.description?.trim().slice(0, 160) || `See open times and book ${provider.displayName} on Appointly.`;
    return {
      title: { absolute: `${title} · Appointly` },
      description,
      openGraph: { title, description, images: provider.photoUrl ? [provider.photoUrl] : undefined },
    };
  } catch {
    // The page still works without its own title, so a slow API must not break it.
    return fallback;
  }
}

export default function Layout({ children }: LayoutProps<"/providers/[id]">) {
  return children;
}
