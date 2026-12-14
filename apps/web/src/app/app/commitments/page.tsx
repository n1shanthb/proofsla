"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Commitment } from "@/lib/types";
import { countByTabs, matchesSearch, matchesTab, type CommitmentTab } from "@/lib/commitments";
import { formatCkb, formatTs, shortId } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, LoadingSkeleton, EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge, commercialTone, evidenceTone, fiberTone } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";

const TABS: { id: CommitmentTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "settled", label: "Settled" },
  { id: "cancelled", label: "Cancelled" },
  { id: "unresolved", label: "Unresolved" },
];

export default function CommitmentsListPage() {
  const [tab, setTab] = useState<CommitmentTab>("all");
  const [q, setQ] = useState("");
  const [list, setList] = useState<Commitment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setList(await api.listCommitments());
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Failed to load commitments");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => countByTabs(list ?? []), [list]);
  const filtered = useMemo(
    () => (list ?? []).filter((c) => matchesTab(c, tab) && matchesSearch(c, q)),
    [list, tab, q],
  );

  if (list === null && !error) return <LoadingSkeleton label="Loading commitments…" />;
  if (error && list === null) return <ErrorState title="Commitments unavailable" message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Service commitments"
        description="Manage financially backed service agreements."
        actions={<Button href="/app/commitments/new">＋ Create commitment</Button>}
      />

      <Card className="!py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-semibold transition",
                  tab === t.id ? "bg-primary-soft text-primary" : "text-muted hover:bg-primary-soft/40 hover:text-ink",
                )}
              >
                {t.label} {counts[t.id]}
              </button>
            ))}
          </div>
          <label className="relative block w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16} />
            <input
              className="w-full rounded-control border border-border bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary"
              placeholder="Search id, service, buyer…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
        </div>
      </Card>

      {error ? <ErrorState title="Partial error" message={error} onRetry={load} /> : null}

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching commitments"
          description="Adjust filters or create a new funded service commitment."
          actionHref="/app/commitments/new"
          actionLabel="Create"
        />
      ) : (
        <Card className="!p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-[#faf9ff] text-xs text-muted">
                  <th className="px-5 py-3 font-semibold">Service</th>
                  <th className="px-3 py-3 font-semibold">Rebate</th>
                  <th className="px-3 py-3 font-semibold">Coverage</th>
                  <th className="px-3 py-3 font-semibold">Commercial</th>
                  <th className="px-3 py-3 font-semibold">Fiber</th>
                  <th className="px-3 py-3 font-semibold">Evidence</th>
                  <th className="px-3 py-3 font-semibold">Updated</th>
                  <th className="px-5 py-3 font-semibold text-right">Action</th>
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
                    <td className="px-3 py-3.5 text-xs text-muted">
                      <div>{formatTs(c.coverage_start)}</div>
                      <div>→ {formatTs(c.coverage_end)}</div>
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge tone={commercialTone(c.commercial_status)}>{c.commercial_status}</StatusBadge>
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge tone={fiberTone(c.fiber_status)}>{c.fiber_status}</StatusBadge>
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge tone={evidenceTone(c.evidence_verdict)}>{c.evidence_verdict}</StatusBadge>
                    </td>
                    <td className="px-3 py-3.5 text-xs text-muted">{formatTs(c.updated_at)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/app/commitments/${c.id}`}
                        className="text-sm font-semibold text-primary hover:underline"
                      >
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
