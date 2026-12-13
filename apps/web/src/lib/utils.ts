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

export function formatTs(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "medium",
    });
  } catch {
    return value;
  }
}
