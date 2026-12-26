import { sizedImageUrl } from "@/lib/images";

/** A photo, or the first letter of the name when there is none. Decorative: show the name beside it. */
export function Avatar({
  name,
  url,
  size = 40,
  className = "rounded-full",
}: {
  name?: string | null;
  url?: string | null;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-tint font-bold text-heading ${className}`}
    >
      {url ? (
        // Already resized and compressed by the image CDN.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={sizedImageUrl(url, size * 2, size * 2)} alt="" width={size} height={size} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        (name?.trim().slice(0, 1).toUpperCase() || "?")
      )}
    </span>
  );
}
