"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  PagedResponse,
  ProviderProfileDto,
  ServiceCategoryDto,
  ServiceDto,
} from "@/types/api";

export default function ProvidersPage() {
  const [providers, setProviders] = useState<ProviderProfileDto[]>([]);
  const [categories, setCategories] = useState<ServiceCategoryDto[]>([]);
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<ServiceCategoryDto[]>("/api/v1/service-categories")
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const load = async () => {
      try {
        const query = new URLSearchParams({
          page: String(page),
          pageSize: "12",
        });
        if (search.trim()) query.set("search", search.trim());

        const [provRes, svcRes] = await Promise.all([
          apiFetch<PagedResponse<ProviderProfileDto>>(
            `/api/v1/providers?${query.toString()}`
          ),
          apiFetch<PagedResponse<ServiceDto>>(
            `/api/v1/services?page=1&pageSize=50${
              selectedCategory ? `&categoryId=${selectedCategory}` : ""
            }${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ""}`
          ),
        ]);

        if (!active) return;

        if (selectedCategory) {
          const matchingProviderIds = new Set(
            svcRes.items.map((s) => s.providerProfileId)
          );
          setProviders(
            provRes.items.filter((p) => matchingProviderIds.has(p.id))
          );
        } else {
          setProviders(provRes.items);
        }

        setServices(svcRes.items);
        setTotalPages(Math.max(1, provRes.totalPages));
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : "Failed to load providers."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [search, selectedCategory, page]);

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Header & Search */}
      <div className="landing-card-shadow rounded-3xl border border-[#eee7e4] bg-white p-7 sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#705a49]">
          Directory
        </p>
        <div className="mt-2 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-[#322214]">
              Discover service providers
            </h1>
            <p className="mt-1 text-sm text-[#4e453e]">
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
              className="w-full rounded-full border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm text-[#1e1b1a] focus:border-[#322214] focus:bg-white focus:outline-none"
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
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === null
                  ? "bg-[#322214] text-white"
                  : "bg-[#f3ecea] text-[#4e453e] hover:bg-[#eadfd5]"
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
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === cat.id
                    ? "bg-[#322214] text-white"
                    : "bg-[#f3ecea] text-[#4e453e] hover:bg-[#eadfd5]"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Provider Grid */}
      {loading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-56 animate-pulse rounded-3xl border border-[#eee7e4] bg-white p-6"
            />
          ))}
        </div>
      ) : providers.length === 0 ? (
        <div className="rounded-3xl border border-[#eee7e4] bg-white p-10 text-center">
          <p className="text-base font-semibold text-[#322214]">
            No matching providers found
          </p>
          <p className="mt-1 text-sm text-[#4e453e]">
            Try clearing your search or category filter, or register as a
            provider to publish services.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {providers.map((provider) => {
            const providerServices = services.filter(
              (s) => s.providerProfileId === provider.id
            );

            return (
              <div
                key={provider.id}
                className="landing-card-shadow flex flex-col justify-between rounded-3xl border border-[#eee7e4] bg-white p-6 transition-all duration-300 hover:-translate-y-1"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eadfd5] text-base font-bold text-[#322214]">
                      {provider.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <span className="rounded-full bg-[#f3ecea] px-3 py-1 text-[11px] font-semibold text-[#4e453e]">
                      {provider.timeZoneId}
                    </span>
                  </div>

                  <h2 className="mt-4 text-lg font-semibold text-[#1e1b1a]">
                    {provider.displayName}
                  </h2>
                  {provider.address && (
                    <p className="mt-0.5 text-xs text-[#705a49]">
                      {provider.address}
                    </p>
                  )}
                  <p className="mt-2 line-clamp-2 text-sm text-[#4e453e]">
                    {provider.description ||
                      "Book available appointments online."}
                  </p>

                  {providerServices.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {providerServices.slice(0, 3).map((svc) => (
                        <span
                          key={svc.id}
                          className="rounded-full bg-[#fff8f5] border border-[#eee7e4] px-2.5 py-0.5 text-[11px] font-medium text-[#4e453e]"
                        >
                          {svc.name} · {svc.durationMinutes}m
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-2">
                  <Link
                    href={`/providers/${provider.id}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#322214] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4a3728] active:scale-[0.99]"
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
            className="rounded-full border border-[#d2c4bb] bg-white px-4 py-1.5 text-xs font-semibold text-[#322214] disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs font-medium text-[#4e453e]">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full border border-[#d2c4bb] bg-white px-4 py-1.5 text-xs font-semibold text-[#322214] disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
