/* Small runtime helpers shared by the content modules.
   GitCMS writes plain JSON from the admin panel, so every boundary here
   must tolerate missing, blank, or wrongly typed values without throwing
   or rendering empty cards/sections. */

export type RawRecord = Record<string, unknown>;

export function isRecord(value: unknown): value is RawRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function asRecord(value: unknown): RawRecord {
  return isRecord(value) ? value : {};
}

export function records(value: unknown): RawRecord[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

export function text(value: unknown, fallback = ""): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed || fallback;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return fallback;
}

export function richText(value: unknown): string {
  const raw = text(value);
  if (!raw) return "";
  if (!/[<>]/.test(raw)) return raw;
  // Treat HTML that has no visible text (e.g. "<p><br></p>") as empty.
  const visible = raw
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .trim();
  if (visible) return raw;
  return /<(?:br|hr)\b/i.test(raw) ? raw : "";
}

export function textList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((entry) => {
        if (typeof entry === "string") return entry.trim();
        if (typeof entry === "number" && Number.isFinite(entry)) {
          return String(entry);
        }
        return "";
      })
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
}

export function number(value: unknown, fallback = 0): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function clampedNumber(
  value: unknown,
  min: number,
  max: number,
  fallback = min,
): number {
  return Math.min(max, Math.max(min, number(value, fallback)));
}

export function boolean(value: unknown): boolean {
  return value === true || value === "true" || value === 1;
}

export function optionalText(value: unknown): string | undefined {
  return text(value) || undefined;
}
