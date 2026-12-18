import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCkb(shannons: number | string | null | undefined): string {
  if (shannons === null || shannons === undefined) return "—";
  const n = typeof shannons === "string" ? parseInt(shannons, shannons.startsWith("0x") ? 16 : 10) : shannons;
  if (Number.isNaN(n)) return "—";
  return `${(n / 1e8).toLocaleString(undefined, { maximumFractionDigits: 4 })} CKB`;
}

export function shortId(id: string | null | undefined, n = 8): string {
  if (!id) return "—";
  if (id.length <= n * 2 + 1) return id;
  return `${id.slice(0, n)}…${id.slice(-n)}`;
}

/**
 * Parse an API timestamp. The backend stores naive UTC values such as
 * `2026-12-15 06:10:43.567390`; those are read as UTC, not local time.
 */
export function parseTs(value: string | null | undefined): Date | null {
  if (!value) return null;
  let v = value.trim().replace(" ", "T");
  v = v.replace(/(\.\d{3})\d+/, "$1");
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(v)) v += "Z";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatTs(value: string | null | undefined): string {
  if (!value) return "—";
  const d = parseTs(value);
  if (!d) return value;
  return `${d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" })} UTC`;
}

export function formatDay(value: string | null | undefined): string {
  const d = parseTs(value);
  if (!d) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Time of day with milliseconds, UTC — for replaying sub-second recorded events. */
export function formatClock(value: string | null | undefined): string {
  const d = parseTs(value);
  if (!d) return "—";
  return `${d.toISOString().slice(11, 23)} UTC`;
}
