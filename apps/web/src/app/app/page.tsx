"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Play,
  Plus,
  Activity,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Commitment, FiberStatus } from "@/lib/types";
import { isFundedCoverage, isPaidRebate } from "@/lib/types";
import { vendorChannelSummary } from "@/lib/fiber";
import { isRecordedHostMode } from "@/lib/runtime";
import { formatCkb, formatTs, shortId } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, Eyebrow } from "@/components/ui/Card";
import { MetricCard } from "@/components/ui/MetricCard";
import { PageHeader } from "@/components/ui/PageHeader";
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
      const list = await api.listCommitments();
      setCommitments(list);
      try {
        setFiber(await api.fiberStatus());
      } catch (fiberErr) {
        setFiber(null);
        setError(
          fiberErr instanceof ApiError
            ? `Fiber status unavailable: ${fiberErr.body}`
            : "Fiber status unavailable — commitments still shown",
        );
      }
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
  const recorded = isRecordedHostMode();
  const stats = useMemo(() => {
    const list = commitments ?? [];
    const committed = list
      .filter((c) => ["FUNDED", "ACTIVE", "UNRESOLVED"].includes(c.commercial_status) || isFundedCoverage(c))
      .reduce((sum, c) => sum + c.rebate_amount_shannons, 0);
    return {
      committed,
      active: list.filter((c) => c.commercial_status === "ACTIVE" || isFundedCoverage(c)).length,
      settled: list.filter((c) => isPaidRebate(c)).length,
      unresolved: list.filter((c) => c.commercial_status === "UNRESOLVED").length,
    };
  }, [commitments]);

  const events = useMemo(
    () =>
      [...(commitments ?? [])]
        .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
        .slice(0, 6),
    [commitments],
  );

  const featured = useMemo(() => {
    const list = commitments ?? [];
    return (
      list.find((c) => c.commercial_status === "ACTIVE" || isFundedCoverage(c)) ??
      list.find((c) => isPaidRebate(c)) ??
      list[0] ??
      null
    );
  }, [commitments]);

  if (loading && !commitments) return <LoadingSkeleton label="Loading overview…" />;
  if (error && !commitments) return <ErrorState title="Overview unavailable" message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace overview"
        description="Financially backed commitments, at a glance."
        actions={
          <Button href="/app/commitments/new">
            <Plus size={18} />
            Create commitment
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Channel local balance"
          value={formatCkb(channel.localBalance)}
          hint={
            recorded
              ? "Recorded snapshot, not a live balance"
              : "Not all local balance is spendable while TLC holds are open"
          }
          icon={Coins}
        />
        <MetricCard
          label="Committed capital"
          value={formatCkb(stats.committed || channel.offeredTlc)}
          hint={
            recorded
              ? "Holds recorded as Received; historical, not currently held"
              : "Rebate capital in active holds / offered TLC"
          }
          icon={Activity}
        />
        <MetricCard label="Settlements" value={String(stats.settled)} hint="Fiber PAID + SETTLED" icon={CheckCircle2} />
        <MetricCard label="Unresolved" value={String(stats.unresolved)} hint="Needs reconcile / evidence" icon={AlertCircle} />
      </div>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <div className="space-y-4">
          <Card>
            <Eyebrow>Next action</Eyebrow>
            {featured ? (
              <>
                <h2 className="mt-2 text-xl font-semibold text-ink">Inspect {featured.covered_service}</h2>
                <p className="mt-1 text-sm text-muted">
                  {formatCkb(featured.rebate_amount_shannons)} · {featured.commercial_status} / {featured.fiber_status}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <StatusBadge tone={commercialTone(featured.commercial_status)}>{featured.commercial_status}</StatusBadge>
                  <StatusBadge tone={fiberTone(featured.fiber_status)}>{featured.fiber_status}</StatusBadge>
                </div>
                <div className="mt-5">
                  <Button href={`/app/commitments/${featured.id}`}>Inspect commitment</Button>
                </div>
              </>
            ) : (
              <EmptyState
                title="No commitments yet"
                description="Create and fund a Fiber hold to see live coverage on testnet."
                actionHref="/app/commitments/new"
                actionLabel="Create commitment"
              />
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-ink">Commitment activity</h2>
              <Button href="/app/commitments" variant="ghost">
                View all
              </Button>
            </div>
            {(commitments ?? []).length === 0 ? (
              <p className="mt-4 text-sm text-muted">No records.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-semibold text-muted">
                      <th className="py-2.5 pr-3 font-semibold">Agreement</th>
                      <th className="py-2.5 pr-3 font-semibold">Rebate</th>
                      <th className="py-2.5 pr-3 font-semibold">Commercial</th>
                      <th className="py-2.5 font-semibold">Fiber</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(commitments ?? []).slice(0, 6).map((c) => (
                      <tr key={c.id} className="border-b border-border/70">
                        <td className="py-3 pr-3">
                          <Link href={`/app/commitments/${c.id}`} className="font-semibold text-primary hover:underline">
                            {shortId(c.id, 6)}
                          </Link>
                          <p className="text-xs text-muted">{c.covered_service}</p>
                        </td>
                        <td className="py-3 pr-3 tabular">{formatCkb(c.rebate_amount_shannons)}</td>
                        <td className="py-3 pr-3">
                          <StatusBadge tone={commercialTone(c.commercial_status)}>{c.commercial_status}</StatusBadge>
                        </td>
                        <td className="py-3">
                          <StatusBadge tone={fiberTone(c.fiber_status)}>{c.fiber_status}</StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink">
                {recorded ? "Network status (recorded 13 Dec 2026)" : "Network status"}
              </h2>
              <span className="rounded-md bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">Testnet</span>
            </div>
            <div className="mt-4 psla-detail-grid">
              <div>
                <span>Local balance</span>
                <strong>{formatCkb(channel.localBalance)}</strong>
              </div>
              <div>
                <span>Offered TLC (held)</span>
                <strong>{formatCkb(channel.offeredTlc)}</strong>
              </div>
              <div>
                <span>Channel</span>
                <strong>{channel.stateName ?? "—"}</strong>
              </div>
              <div>
                <span>Node version</span>
                <strong>{fiber?.vendor?.version ? `v${fiber.vendor.version}` : "—"}</strong>
              </div>
            </div>
          </Card>

          <Card>
            <h2 className="text-lg font-semibold text-ink">Recent events</h2>
            {events.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No events yet.</p>
            ) : (
              <ul className="mt-4">
                {events.map((c, i) => (
                  <li
                    key={c.id}
                    className="relative border-l-2 border-[#ddd6fe] pb-5 pl-[18px] last:border-transparent last:pb-0"
                  >
                    <span
                      className={`absolute -left-[9px] top-1 h-3 w-3 rounded-full border-[3px] border-white ${
                        i === 0 ? "bg-success" : "bg-[#a78bfa]"
                      }`}
                    />
                    <p className="text-sm font-semibold text-ink">
                      {c.commercial_status} · {c.fiber_status}
                    </p>
                    <p className="text-xs text-muted">
                      <Link href={`/app/commitments/${c.id}`} className="text-primary hover:underline">
                        {shortId(c.id, 6)}
                      </Link>{" "}
                      · {formatTs(c.updated_at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Card className="overflow-hidden psla-hero !p-0">
        <div className="flex flex-wrap items-center gap-6 px-6 py-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft">
            <Play className="text-primary" size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <Eyebrow>Interactive demo</Eyebrow>
            <h2 className="mt-1 text-lg font-semibold text-ink">Run breach, healthy, conflict, and replay</h2>
            <p className="text-sm text-muted">Live Fiber testnet or recorded evidence — modes stay separate.</p>
          </div>
          <Button href="/demo">Open judge demo</Button>
        </div>
      </Card>
    </div>
  );
}
