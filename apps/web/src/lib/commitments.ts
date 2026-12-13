import type { Commitment, CommercialStatus } from "./types";
import { isFundedCoverage, isPaidRebate } from "./types";

export type CommitmentTab = "all" | "active" | "settled" | "cancelled" | "unresolved";

export function matchesTab(c: Commitment, tab: CommitmentTab): boolean {
  if (tab === "all") return true;
  if (tab === "active") return c.commercial_status === "ACTIVE" || isFundedCoverage(c);
  if (tab === "settled") return isPaidRebate(c) || c.commercial_status === "SETTLED";
  if (tab === "cancelled") return c.commercial_status === "CANCELLED" || c.fiber_status === "CANCELLED";
  if (tab === "unresolved") return c.commercial_status === "UNRESOLVED";
  return true;
}

export function matchesSearch(c: Commitment, q: string): boolean {
  if (!q.trim()) return true;
  const needle = q.trim().toLowerCase();
  return (
    c.id.toLowerCase().includes(needle) ||
    c.covered_service.toLowerCase().includes(needle) ||
    c.buyer_id.toLowerCase().includes(needle) ||
    (c.invoice_hash?.toLowerCase().includes(needle) ?? false)
  );
}

export function countByTabs(commitments: Commitment[]) {
  return {
    all: commitments.length,
    active: commitments.filter((c) => matchesTab(c, "active")).length,
    settled: commitments.filter((c) => matchesTab(c, "settled")).length,
    cancelled: commitments.filter((c) => matchesTab(c, "cancelled")).length,
    unresolved: commitments.filter((c) => matchesTab(c, "unresolved")).length,
  };
}

export function settlementBucket(c: Commitment): "paid" | "cancelled" | "unresolved" | "other" {
  if (isPaidRebate(c)) return "paid";
  if (c.fiber_status === "CANCELLED" || c.commercial_status === "CANCELLED") return "cancelled";
  if (c.commercial_status === "UNRESOLVED") return "unresolved";
  return "other";
}

export function commercialLabel(status: CommercialStatus): string {
  return status.replace(/_/g, " ");
}