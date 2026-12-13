"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Commitment, FiberStatus } from "@/lib/types";
import { isFundedCoverage, isPaidRebate } from "@/lib/types";
import { vendorChannelSummary } from "@/lib/fiber";
import { formatCkb, formatTs, shortId } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, Eyebrow, Metric } from "@/components/ui/Card";
import { ErrorState, LoadingSkeleton, EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge, commercialTone, fiberTone } from "@/components/ui/StatusBadge";

export default function OverviewPage() {
  const [fiber, setFiber] = useState<FiberStatus | null>(null);
  const [commitments, setCommitments] = useState<Commitment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [f, list] = await Promise.all([api.fiberStatus(), api.listCommitments()]);
      setFiber(f);
      setCommitments(list);
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Failed to load overview");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const channel = vendorChannelSummary(fiber);
  const stats = useMemo(() => {
    const list = commitments ?? [];
    return {
      active: list.filter((c) => c.commercial_status === "ACTIVE" || isFundedCoverage(c)).length,
      settled: list.filter((c) => isPaidRebate(c)).length,
      unresolved: list.filter((c) => c.commercial_status === "UNRESOLVED").length,
    };
  }, [commitments]);

  const events = useMemo(
    () =>
      [...(commitments ?? [])]
        .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
        .slice(0, 8),
    [commitments],
  );

  if (loading && !commitments) return <LoadingSkeleton label="Loading overview…" />;
  if (error && !commitments) return <ErrorState title="Overview unavailable" message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <OverviewHeader />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Available capacity" value={formatCkb(channel.localBalance)} hint="Vendor local balance" />
        <MetricCard label="Committed (offered TLC)" value={formatCkb(channel.offeredTlc)} hint="Held in channel offers" />
        <MetricCard label="Active / funded" value={String(stats.active)} hint="Commercial active or funded + Received" />
        <MetricCard
          label="Settled / unresolved"
          value={`${stats.settled} / ${stats.unresolved}`}
          hint="Paid rebates vs unresolved"
        />
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <Eyebrow>Recent activity</Eyebrow>
            <h2 className="text-lg font-semibold text-ink">Commitment events</h2>
          </div>
          <Button href="/app/commitments/new" variant="secondary">
            <Plus size={16} />
            Create
          </Button>
        </div>
        {events.length === 0 ? (
          <OverviewEmptyState />
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {events.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <Link href={`/app/commitments/${c.id}`} className="font-semibold text-primary hover:underline">
                    {shortId(c.id)}
                  </Link>
                  <p className="text-sm text-muted">
                    {c.covered_service} · {formatTs(c.updated_at)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge tone={commercialTone(c.commercial_status)}>{c.commercial_status}</StatusBadge>
                  <StatusBadge tone={fiberTone(c.fiber_status)}>{c.fiber_status}</StatusBadge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function OverviewHeader() {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Vendor console</p>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Overview</h1>
        <p className="mt-1 text-muted">Live Fiber testnet readbacks and commercial commitments.</p>
      </div>
      <Button href="/app/commitments/new">
        <Plus size={18} />
        New commitment
      </Button>
    </div>
  );
}

function OverviewEmptyState() {
  return (
    <div className="mt-4">
      <EmptyState
        title="No commitments yet"
        description="Create a service commitment and fund a Fiber hold to see live coverage on testnet."
        actionHref="/app/commitments/new"
        actionLabel="Create commitment"
      />
    </div>
  );
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card>
      <Eyebrow>{label}</Eyebrow>
      <Metric>{value}</Metric>
      <p className="mt-2 text-sm text-muted">{hint}</p>
    </Card>
  );
}