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

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status]?.style ?? "bg-[#f3ecea] text-[#4e453e]";
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${style}`}
    >
      {humanizeStatus(status)}
    </span>
  );
}
