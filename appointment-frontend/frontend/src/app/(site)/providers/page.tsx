"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { RatingStars } from "@/components/RatingStars";
import { apiFetch, ApiError, fetchAllPages } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import type {
  PagedResponse,
  ProviderProfileDto,
  ServiceCategoryDto,
  ServiceDto,
} from "@/types/api";

const PAGE_SIZE = 12;
const SORTS = [
  { value: "name", label: "Name (A–Z)" },
  { value: "rating", label: "Top rated" },
];

interface Directory {
  key: string;
  providers: ProviderProfileDto[];
  totalPages: number;
  totalCount: number;
  error: string | null;
}

export default function ProvidersPage() {
  const [categories, setCategories] = useState<ServiceCategoryDto[]>([]);
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("name");
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [directory, setDirectory] = useState<Directory | null>(null);
  const term = useDebounced(search.trim());

  useEffect(() => {
    apiFetch<ServiceCategoryDto[]>("/api/v1/service-categories")
      .then(setCategories)
      .catch(() => {});
    // Service chips on the cards are supplementary; the grid renders without them.
    fetchAllPages<ServiceDto>("/api/v1/services")
      .then(setServices)
      .catch(() => {});
  }, []);

  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(PAGE_SIZE),
    sort,
  });
  if (term) params.set("search", term);
  if (selectedCategory) params.set("categoryId", String(selectedCategory));
  const key = params.toString();

  useEffect(() => {
    let active = true;
    apiFetch<PagedResponse<ProviderProfileDto>>(`/api/v1/providers?${key}`)
      .then((res) => {
        if (!active) return;
        setDirectory({
          key,
          providers: res.items,
          totalPages: Math.max(1, res.totalPages),
          totalCount: res.totalCount,
          error: null,
        });
      })
      .catch((err) => {
        if (!active) return;
        setDirectory({
          key,
          providers: [],
          totalPages: 1,
          totalCount: 0,
          error: err instanceof ApiError ? err.message : "Failed to load providers.",
        });
      });
    return () => {
      active = false;
    };
  }, [key]);

  const providers = directory?.providers ?? [];
  const totalPages = directory?.totalPages ?? 1;
  const error = directory?.error ?? null;
  // Keep showing the previous results, dimmed, while a new query is in flight.
  const refreshing = directory !== null && directory.key !== key;

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Header & Search */}
      <div className="landing-card-shadow rounded-3xl border border-line bg-surface p-7 sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
          Directory
        </p>
        <div className="mt-2 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-heading">
              Discover service providers
            </h1>
            <p className="mt-1 text-sm text-body">
              Select a provider to view services, real-time availability, and
              verified customer reviews.
            </p>
          </div>
          <div className="w-full md:w-80">
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search providers or services..."
              aria-label="Search providers or services"
              className="ui-input w-full rounded-full px-4 py-2.5 text-sm text-ink"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        {categories.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                setPage(1);
              }}
              aria-pressed={selectedCategory === null}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition hover:shadow-sm ${
                selectedCategory === null
                  ? "bg-primary text-white"
                  : "bg-sunken text-body hover:bg-tint"
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setPage(1);
                }}
                aria-pressed={selectedCategory === cat.id}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition hover:shadow-sm ${
                  selectedCategory === cat.id
                    ? "bg-primary text-white"
                    : "bg-sunken text-body hover:bg-tint"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="animate-fade-in rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {directory && !error && (
        <div className="flex items-center justify-between gap-3 px-1">
          <p role="status" className="text-sm text-body">
            <span className="font-semibold text-heading">{directory.totalCount}</span>{" "}
            provider{directory.totalCount === 1 ? "" : "s"}
          </p>
          <label className="flex items-center gap-2 text-xs font-semibold text-accent">
            Sort by
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="ui-input rounded-full px-3 py-1.5 text-xs font-semibold text-heading"
            >
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {/* Provider Grid */}
      {directory === null ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-56 animate-pulse rounded-3xl border border-line bg-surface p-6"
            />
          ))}
        </div>
      ) : error ? null : providers.length === 0 ? (
        <div className="rounded-3xl border border-line bg-surface p-10 text-center">
          <p className="text-base font-semibold text-heading">
            No matching providers found
          </p>
          <p className="mt-1 text-sm text-body">
            Try clearing your search or category filter, or register as a
            provider to publish services.
          </p>
        </div>
      ) : (
        <div
          aria-busy={refreshing}
          className={`grid gap-6 transition-opacity md:grid-cols-2 lg:grid-cols-3 ${refreshing ? "opacity-60" : ""}`}
        >
          {providers.map((provider, index) => {
            const providerServices = services.filter(
              (s) => s.providerProfileId === provider.id
            );

            return (
              <div
                key={provider.id}
                style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
                className="landing-card-shadow glow group animate-fade-up flex flex-col justify-between rounded-3xl border border-line bg-surface p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Avatar
                      name={provider.displayName}
                      url={provider.photoUrl}
                      size={56}
                      className="rounded-2xl transition-all duration-500 group-hover:rounded-[28px] group-hover:bg-primary group-hover:text-white"
                    />
                    <RatingStars rating={provider.averageRating} count={provider.reviewCount} />
                  </div>

                  <h2 className="mt-4 text-lg font-semibold text-ink">
                    {provider.displayName}
                  </h2>
                  <p className="mt-0.5 text-xs text-accent">
                    {[provider.address, provider.timeZoneId.replace(/_/g, " ")].filter(Boolean).join(" · ")}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-body">
                    {provider.description ||
                      "Book available appointments online."}
                  </p>

                  {providerServices.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {providerServices.slice(0, 3).map((svc) => (
                        <span
                          key={svc.id}
                          className="rounded-full bg-canvas border border-line px-2.5 py-0.5 text-[11px] font-medium text-body"
                        >
                          {svc.name} · {formatPrice(svc.price)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-2">
                  <Link
                    href={`/providers/${provider.id}`}
                    className="ui-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold"
                  >
                    <span>View Schedule &amp; Book</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-full border border-line-strong bg-surface px-4 py-1.5 text-xs font-semibold text-heading disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs font-medium text-body">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full border border-line-strong bg-surface px-4 py-1.5 text-xs font-semibold text-heading disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
