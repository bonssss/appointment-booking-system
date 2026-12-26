"use client";

import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Pager } from "@/components/Pager";
import { usePagedList } from "@/components/admin/usePagedList";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import type { AdminReviewDto } from "@/types/api";

const FILTERS = [
  { label: "All", query: "" },
  { label: "Visible", query: "&isVisible=true" },
  { label: "Hidden", query: "&isVisible=false" },
];

export function ReviewModeration({ search }: { search: string }) {
  const [filter, setFilter] = useState("");
  const term = useDebounced(search.trim());
  // The page belongs to one filter and search; changing either starts again at page 1.
  const listKey = `${filter}&search=${encodeURIComponent(term)}`;
  const [paging, setPaging] = useState({ listKey, page: 1 });
  const page = paging.listKey === listKey ? paging.page : 1;
  const list = usePagedList<AdminReviewDto>(`/api/v1/admin/reviews?page=${page}&pageSize=20${listKey}`);

  const [hiding, setHiding] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setVisible = async (id: number, isVisible: boolean) => {
    setError(null);
    setSaving(true);
    try {
      await apiFetch<void>(`/api/v1/admin/reviews/${id}/visibility`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ isVisible, reason: isVisible ? null : reason.trim() || null }),
      });
      setHiding(null);
      setReason("");
      list.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update the review.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-line bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-heading">Reviews</h2>
          <p className="text-sm text-body">Hidden reviews disappear from the provider&apos;s page and rating.</p>
        </div>
        <div role="group" aria-label="Filter reviews" className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              aria-pressed={filter === f.query}
              onClick={() => setFilter(f.query)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                filter === f.query ? "bg-primary text-white" : "border border-line bg-surface text-body hover:bg-tint"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {(error ?? list.error) && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error ?? list.error}
        </p>
      )}
      {list.loading && <div className="skeleton h-24" aria-label="Loading reviews" />}
      {!list.loading && !list.error && list.items.length === 0 && (
        <p className="rounded-2xl bg-subtle px-4 py-6 text-center text-sm text-body">No reviews found.</p>
      )}

      <ul aria-busy={list.refreshing} className={`space-y-2.5 ${list.refreshing ? "opacity-60" : ""}`}>
        {list.items.map((r) => (
          <li key={r.id} className="rounded-2xl border border-line bg-canvas p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 gap-3">
                <Avatar name={r.customerName} url={r.customerPhotoUrl} size={36} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {r.rating} ★ for {r.providerDisplayName}
                    {!r.isVisible && (
                      <span className="ml-2 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        Hidden
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-accent">
                    {r.customerName} · {formatDateTime(r.createdAtUtc)}
                  </p>
                  <p className="mt-1.5 break-words text-sm text-body">{r.comment || "No comment."}</p>
                </div>
              </div>
              {hiding !== r.id && (
                <button
                  type="button"
                  disabled={saving}
                  aria-label={`${r.isVisible ? "Hide" : "Restore"} the review by ${r.customerName}`}
                  onClick={() => {
                    setReason("");
                    if (r.isVisible) setHiding(r.id);
                    else void setVisible(r.id, true);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                    r.isVisible ? "border border-amber-300 bg-amber-50 text-amber-800" : "bg-primary text-white"
                  }`}
                >
                  {r.isVisible ? "Hide" : "Restore"}
                </button>
              )}
            </div>
            {hiding === r.id && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void setVisible(r.id, false);
                }}
                className="mt-3 flex flex-wrap gap-2"
              >
                <input
                  autoFocus
                  aria-label="Reason for hiding (optional)"
                  value={reason}
                  maxLength={500}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason, for the activity log (optional)"
                  className="min-w-[200px] flex-1 rounded-2xl border border-line-strong bg-surface px-4 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Hide review
                </button>
                <button
                  type="button"
                  onClick={() => setHiding(null)}
                  className="rounded-full border border-line-strong px-4 py-2 text-xs font-semibold text-heading"
                >
                  Keep it
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
      <Pager page={page} totalPages={list.totalPages} onChange={(next) => setPaging({ listKey, page: next })} />
    </div>
  );
}
