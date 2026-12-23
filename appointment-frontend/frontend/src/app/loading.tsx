export default function Loading() {
  return (
    <div
      className="animate-fade-in space-y-6 rounded-[28px] border border-[#eee7e4] bg-[#fcf8f5] p-6"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="skeleton h-7 w-48" />
          <div className="skeleton h-4 w-72" />
        </div>
        <div className="skeleton h-9 w-28 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="skeleton h-28 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="skeleton h-64 rounded-2xl lg:col-span-8" />
        <div className="skeleton h-64 rounded-2xl lg:col-span-4" />
      </div>
    </div>
  );
}
