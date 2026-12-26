"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import type { PagedResponse } from "@/types/api";

/** Loads one page of an admin list and keeps the previous page visible while the next loads. */
export function usePagedList<T>(path: string) {
  const [result, setResult] = useState<{ path: string; data: PagedResponse<T> | null; error: string | null }>();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch<PagedResponse<T>>(path, { auth: true })
      .then((data) => active && setResult({ path, data, error: null }))
      .catch(
        (err) =>
          active &&
          setResult({ path, data: null, error: err instanceof ApiError ? err.message : "Could not load this list." })
      );
    return () => {
      active = false;
    };
  }, [path, version]);

  return {
    items: result?.data?.items ?? [],
    totalPages: result?.data?.totalPages ?? 1,
    error: result?.error ?? null,
    loading: !result,
    refreshing: result !== undefined && result.path !== path,
    reload: useCallback(() => setVersion((v) => v + 1), []),
  };
}
