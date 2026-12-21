const STATUS_STYLES: Record<string, string> = {
  Pending: "bg-[#eadfd5] text-[#322214]",
  Confirmed: "bg-emerald-100 text-emerald-800",
  Completed: "bg-[#322214] text-white",
  Rejected: "bg-red-100 text-red-800",
  CancelledByCustomer: "bg-slate-200 text-slate-700",
  CancelledByProvider: "bg-slate-200 text-slate-700",
  NoShow: "bg-amber-100 text-amber-800",
  Rescheduled: "bg-purple-100 text-purple-800",
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] ?? "bg-[#f3ecea] text-[#4e453e]";
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${style}`}
    >
      {status}
    </span>
  );
}
