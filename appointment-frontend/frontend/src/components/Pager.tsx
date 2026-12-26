/** Previous / next controls; renders nothing for a single page. */
export function Pager({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const button =
    "rounded-full border border-line-strong bg-surface px-4 py-1.5 text-xs font-semibold text-heading disabled:opacity-40";
  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-3 pt-2">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className={button}>
        Previous
      </button>
      <span className="text-xs font-medium text-body">
        Page {page} of {totalPages}
      </span>
      <button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)} className={button}>
        Next
      </button>
    </nav>
  );
}
