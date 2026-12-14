"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Commitment } from "@/lib/types";
import { settlementBucket } from "@/lib/commitments";
import { formatCkb, formatTs, shortId } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, LoadingSkeleton, EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";

type SettlementFilter = "paid" | "cancelled" | "unresolved";

const FILTERS: { id: SettlementFilter; label: string }[] = [
  { id: "paid", label: "Paid rebates" },
  { id: "cancelled", label: "Cancelled holds" },
  { id: "unresolved", label: "Unresolved" },
];

export default function SettlementsPage() {
  const [filter, setFilter] = useState<SettlementFilter>("paid");
  const [list, setList] = useState<Commitment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setList(await api.listCommitments());
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Failed to load");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () => (list ?? []).filter((c) => settlementBucket(c) === filter),
    [list, filter],
  );

  if (list === null && !error) return <LoadingSkeleton label="Loading settlements…" />;
  if (error && list === null) return <ErrorState title="Unavailable" message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settlements"
        description="Paid rebates require Fiber PAID and commercial SETTLED — never assumed in UI."
      />

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-semibold",
              filter === f.id ? "bg-primary-soft text-primary" : "text-muted hover:bg-primary-soft/40",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No items" description="No commitments match this settlement filter." />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-[#faf9ff] text-xs text-muted">
                  <th className="px-5 py-3 font-semibold">Transaction</th>
                  <th className="px-3 py-3 font-semibold">Amount</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Evidence</th>
                  <th className="px-3 py-3 font-semibold">Updated</th>
                  <th className="px-5 py-3 font-semibold text-right">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="border-b border-border/80 hover:bg-primary-soft/20">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-ink">{c.covered_service}</p>
                      <p className="font-mono text-xs text-muted">{shortId(c.id, 6)}</p>
                    </td>
                    <td className="px-3 py-3.5 tabular font-semibold">{formatCkb(c.rebate_amount_shannons)}</td>
                    <td className="px-3 py-3.5">
                      <StatusBadge tone="soft">
                        {c.commercial_status} / {c.fiber_status}
                      </StatusBadge>
                    </td>
                    <td className="px-3 py-3.5 text-muted">{c.evidence_verdict}</td>
                    <td className="px-3 py-3.5 text-xs text-muted">{formatTs(c.updated_at)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <Link href={`/app/settlements/${c.id}`} className="font-semibold text-primary hover:underline">
                        Open →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
