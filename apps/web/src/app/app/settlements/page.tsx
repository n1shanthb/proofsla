"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import type { Commitment } from "@/lib/types";
import { settlementBucket } from "@/lib/commitments";
import { formatCkb, shortId } from "@/lib/utils";
import { Card, Eyebrow } from "@/components/ui/Card";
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
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Fiber</p>
        <h1 className="text-3xl font-bold text-ink">Settlements</h1>
        <p className="mt-1 text-muted">Paid rebates require Fiber PAID and commercial SETTLED — never assumed in UI.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cn(
              "rounded-control px-3 py-2 text-sm font-semibold",
              filter === f.id ? "psla-gradient text-white" : "bg-white text-muted border border-border",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No items" description="No commitments match this settlement filter." />
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => (
            <Card key={c.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Eyebrow>{c.covered_service}</Eyebrow>
                <p className="font-semibold text-ink">{formatCkb(c.rebate_amount_shannons)}</p>
                <p className="text-sm text-muted">{shortId(c.id)}</p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge tone="soft">
                  {c.commercial_status} / {c.fiber_status}
                </StatusBadge>
                <Link href={`/app/settlements/${c.id}`} className="text-sm font-semibold text-primary hover:underline">
                  Receipt →
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}