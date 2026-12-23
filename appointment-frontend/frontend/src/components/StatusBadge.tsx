const STATUS_STYLES: Record<string, { label: string; style: string }> = {
  Pending: { label: "Pending", style: "bg-[#eadfd5] text-[#322214]" },
  Confirmed: { label: "Confirmed", style: "bg-emerald-100 text-emerald-800" },
  Completed: { label: "Completed", style: "bg-[#322214] text-white" },
  Rejected: { label: "Rejected", style: "bg-red-100 text-red-800" },
  Rescheduled: { label: "Rescheduled", style: "bg-indigo-100 text-indigo-800" },
  CancelledByCustomer: {
    label: "Cancelled by customer",
    style: "bg-slate-200 text-slate-700",
  },
  CancelledByProvider: {
    label: "Cancelled by provider",
    style: "bg-orange-100 text-orange-800",
  },
  CancelledByAdmin: {
    label: "Cancelled by admin",
    style: "bg-rose-100 text-rose-800",
  },
  NoShow: { label: "No-show", style: "bg-amber-100 text-amber-800" },
};

/** Turn a raw API enum (e.g. CancelledByCustomer) into readable copy. */
export function humanizeStatus(status: string): string {
  const known = STATUS_STYLES[status];
  if (known) return known.label;
  return status
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (char) => char.toUpperCase());
}

const ACTIVE_STATUSES = new Set(["Pending", "Confirmed"]);
const DOT_COLORS: Record<string, string> = {
  Pending: "bg-[#8b6f56]",
  Confirmed: "bg-emerald-600",
  Completed: "bg-[#dec1ac]",
  Rejected: "bg-red-500",
  Rescheduled: "bg-indigo-500",
  CancelledByCustomer: "bg-slate-500",
  CancelledByProvider: "bg-orange-500",
  CancelledByAdmin: "bg-rose-500",
  NoShow: "bg-amber-500",
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status]?.style ?? "bg-[#f3ecea] text-[#4e453e]";
  const dot = DOT_COLORS[status] ?? "bg-[#8b6f56]";
  const isActive = ACTIVE_STATUSES.has(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-black/5 transition-transform duration-200 hover:scale-[1.03] ${style}`}
    >
      <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
        {isActive && (
          <span
            className={`animate-soft-pulse absolute inline-flex h-full w-full rounded-full ${dot}`}
          />
        )}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${dot}`} />
      </span>
      {humanizeStatus(status)}
    </span>
  );
}
