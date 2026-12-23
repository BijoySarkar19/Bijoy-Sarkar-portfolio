export const DEFAULT_PROJECT_IMAGE_ASPECT = "16 / 9";
export const DEFAULT_PROJECT_IMAGE_FIT = "contain" as const;

export type ProjectImageFit = "contain" | "cover";

export const PROJECT_ASPECT_PRESETS = [
  { label: "16:9", value: "16 / 9", note: "Widescreen (recommended)" },
  { label: "16:10", value: "16 / 10", note: "Laptop / Display" },
  { label: "3:2", value: "3 / 2", note: "Classic landscape" },
  { label: "4:3", value: "4 / 3", note: "Standard" },
  { label: "1:1", value: "1 / 1", note: "Square" },
  { label: "21:9", value: "21 / 9", note: "Ultrawide" },
] as const;

/**
 * Safely normalizes an aspect ratio string ("W / H" or "W:H") to prevent CSS injection.
 * Only positive integers between 1 and 100 are accepted.
 */
export function sanitizeAspectRatio(value?: string | null, fallback = DEFAULT_PROJECT_IMAGE_ASPECT): string {
  if (!value || typeof value !== "string") return fallback;
  const match = value.trim().match(/^(\d{1,3})\s*[\/:]\s*(\d{1,3})$/);
  if (!match) return fallback;
  const w = Number.parseInt(match[1], 10);
  const h = Number.parseInt(match[2], 10);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1 || w > 100 || h > 100) {
    return fallback;
  }
  return `${w} / ${h}`;
}

export function sanitizeImageFit(value?: string | null): ProjectImageFit {
  return value === "cover" ? "cover" : "contain";
}

export function parseAspectParts(value?: string | null): { w: string; h: string } {
  const clean = sanitizeAspectRatio(value);
  const [w, h] = clean.split("/").map((p) => p.trim());
  return { w: w || "16", h: h || "9" };
}
