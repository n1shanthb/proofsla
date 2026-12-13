"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Commitment } from "@/lib/types";
import { countByTabs, matchesSearch, matchesTab, type CommitmentTab } from "@/lib/commitments";
import { CommitmentCard } from "@/components/CommitmentCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingSkeleton, EmptyState } from "@/components/ui/EmptyState";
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
    <CommitmentsPageContent
      tab={tab}
      setTab={setTab}
      counts={counts}
      q={q}
      setQ={setQ}
      filtered={filtered}
      error={error}
      load={load}
    />
  );
}

function CommitmentsPageContent({
  tab,
  setTab,
  counts,
  q,
  setQ,
  filtered,
  error,
  load,
}: {
  tab: CommitmentTab;
  setTab: (t: CommitmentTab) => void;
  counts: ReturnType<typeof countByTabs>;
  q: string;
  setQ: (q: string) => void;
  filtered: Commitment[];
  error: string | null;
  load: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Commercial</p>
          <h1 className="text-3xl font-bold text-ink">Commitments</h1>
        </div>
        <Button href="/app/commitments/new">Create commitment</Button>
      </div>

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "rounded-control px-3 py-2 text-sm font-semibold",
                tab === t.id ? "psla-gradient text-white" : "bg-primary-soft/50 text-muted hover:text-ink",
              )}
            >
              {t.label} ({counts[t.id]})
            </button>
          ))}
        </div>
        <label className="relative block max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
          <input
            className="w-full rounded-control border border-border bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary"
            placeholder="Search id, service, buyer…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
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
        <CommitmentGrid filtered={filtered} />
      )}
    </div>
  );
}

function CommitmentGrid({ filtered }: { filtered: Commitment[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {filtered.map((c) => (
        <CommitmentCard key={c.id} commitment={c} />
      ))}
    </div>
  );
}