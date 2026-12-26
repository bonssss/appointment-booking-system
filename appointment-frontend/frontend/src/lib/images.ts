import { apiFetch } from "@/lib/api";

/** Largest side kept when an image is prepared for upload. */
const MAX_SIDE = 1600;

/** Ask Cloudinary for a cropped, compressed copy at the size actually shown. */
export function sizedImageUrl(url: string, width: number, height: number): string {
  if (!url.startsWith("https://res.cloudinary.com/")) return url;
  return url.replace("/image/upload/", `/image/upload/c_fill,g_auto,w_${width},h_${height},f_auto,q_auto/`);
}

/**
 * Shrink a photo in the browser before sending it. Phone photos are often larger than
 * the server accepts, and redrawing also removes the location stored inside them.
 */
export async function prepareImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This file can't be opened as an image. Choose a JPG, PNG or WebP.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Browsers that cannot write WebP produce a PNG instead, which is also accepted.
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.88));
  if (!blob) throw new Error("This image could not be prepared. Try a different one.");
  return blob;
}

export async function uploadImage(path: string, image: Blob): Promise<string> {
  const body = new FormData();
  body.append("file", image, "image");
  const { url } = await apiFetch<{ url: string }>(path, { method: "PUT", auth: true, body });
  return url;
}

export const removeImage = (path: string) => apiFetch<void>(path, { method: "DELETE", auth: true });
