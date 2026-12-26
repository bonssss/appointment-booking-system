"use client";

import { useState } from "react";
import { Pager } from "@/components/Pager";
import { usePagedList } from "@/components/admin/usePagedList";
import { formatDateTime } from "@/lib/format";
import type { AuditEntryDto } from "@/types/api";

const ACTIONS: Record<string, string> = {
  UserRoleChanged: "changed the role of",
  UserSuspended: "suspended",
  UserActivated: "reactivated",
  ProviderApproved: "approved the provider",
  ProviderSuspended: "suspended the provider",
  ReviewHidden: "hid the",
  ReviewRestored: "restored the",
  CategoryCreated: "added the category",
  CategoryUpdated: "edited the category",
  CategoryDeactivated: "deactivated the category",
};

export function AdminActivity() {
  const [page, setPage] = useState(1);
  const list = usePagedList<AuditEntryDto>(`/api/v1/admin/audit-log?page=${page}&pageSize=20`);

  return (
    <div className="space-y-4 rounded-2xl border border-line bg-surface p-6">
      <div>
        <h2 className="text-lg font-semibold text-heading">Activity</h2>
        <p className="text-sm text-body">Every change made by an administrator, newest first.</p>
      </div>
      {list.error && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {list.error}
        </p>
      )}
      {list.loading && <div className="skeleton h-24" aria-label="Loading activity" />}
      {!list.loading && !list.error && list.items.length === 0 && (
        <p className="rounded-2xl bg-subtle px-4 py-6 text-center text-sm text-body">Nothing has been changed yet.</p>
      )}
      <ol aria-busy={list.refreshing} className={`divide-y divide-line ${list.refreshing ? "opacity-60" : ""}`}>
        {list.items.map((entry) => (
          <li key={entry.id} className="py-3 text-sm">
            <p className="break-words text-body">
              <span className="font-semibold text-ink">{entry.adminName}</span>{" "}
              {ACTIONS[entry.action] ?? entry.action}{" "}
              <span className="font-semibold text-ink">{entry.targetName}</span>
              {entry.details && <span> ({entry.details})</span>}
            </p>
            <time dateTime={entry.createdAtUtc} className="text-xs text-accent">
              {formatDateTime(entry.createdAtUtc)}
            </time>
          </li>
        ))}
      </ol>
      <Pager page={page} totalPages={list.totalPages} onChange={setPage} />
    </div>
  );
}
