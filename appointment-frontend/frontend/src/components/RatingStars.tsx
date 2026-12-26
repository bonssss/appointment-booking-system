/** Compact "★ 4.5 (12)" rating, or a "New" pill when there are no reviews. */
export function RatingStars({ rating, count }: { rating: number; count: number }) {
  if (count === 0) {
    return (
      <span className="rounded-full bg-tint px-2.5 py-0.5 text-[11px] font-semibold text-heading">
        New
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 text-xs font-semibold text-heading"
      aria-label={`Rated ${rating.toFixed(1)} out of 5 from ${count} review${count === 1 ? "" : "s"}`}
    >
      <span aria-hidden="true" className="text-amber-500">★</span>
      {rating.toFixed(1)}
      <span className="font-medium text-faint">({count})</span>
    </span>
  );
}
