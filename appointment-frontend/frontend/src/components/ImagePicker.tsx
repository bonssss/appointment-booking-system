"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { ApiError } from "@/lib/api";
import { prepareImage, sizedImageUrl } from "@/lib/images";

/**
 * Choose, replace or remove one image, by button or by dropping a file on it.
 * The parent decides what picking does: upload now, or keep it until a form is saved.
 */
export function ImagePicker({
  label,
  hint,
  url,
  shape = "square",
  onPick,
  onRemove,
}: {
  label: string;
  hint?: string;
  url?: string | null;
  shape?: "circle" | "square" | "wide";
  onPick: (image: Blob) => void | Promise<void>;
  onRemove: () => void | Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: "upload" | "remove", work: () => void | Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const pick = (file?: File) => {
    if (file && !busy) void run("upload", async () => onPick(await prepareImage(file)));
  };

  const [width, height] = shape === "wide" ? [160, 96] : [96, 96];
  return (
    <div
      role="group"
      aria-label={label}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        pick(event.dataTransfer.files[0]);
      }}
      className={`flex flex-wrap items-center gap-5 rounded-2xl border border-dashed p-4 transition-colors duration-200 ${
        dragging ? "border-brand bg-tint/60" : "border-line-strong bg-canvas"
      }`}
    >
      <span
        style={{ width, height }}
        className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-sunken text-faint ${
          shape === "circle" ? "rounded-full" : "rounded-2xl"
        }`}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={url} src={sizedImageUrl(url, width * 2, height * 2)} alt={label} className="animate-fade-in h-full w-full object-cover" />
        ) : (
          <Icon name="image" className="h-7 w-7" />
        )}
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-panel/60">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          </span>
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-heading">{label}</p>
        <p className="mt-0.5 text-xs text-body">{hint ?? "JPG, PNG or WebP. You can also drop a file here."}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-label={`${label} file`}
            onChange={(event) => {
              pick(event.target.files?.[0]);
              // Lets the same file be chosen again after an error.
              event.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => inputRef.current?.click()}
            className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
          >
            {busy === "upload" ? "Uploading..." : url ? "Change" : "Choose image"}
          </button>
          {url && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void run("remove", onRemove)}
              className="rounded-full border border-line-strong px-4 py-1.5 text-xs font-semibold text-body transition hover:bg-subtle disabled:opacity-60"
            >
              {busy === "remove" ? "Removing..." : "Remove"}
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-2 text-xs font-medium text-red-700">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
