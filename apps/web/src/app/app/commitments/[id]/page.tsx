"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment } from "@/lib/types";
import { formatCkb, formatTs } from "@/lib/utils";
import { CommitmentActions } from "@/components/CommitmentActions";
import { CommitmentStatusChips } from "@/components/CommitmentStatusChips";
import { CopyIdentifier } from "@/components/ui/CopyIdentifier";
import { Card, Eyebrow } from "@/components/ui/Card";
import { StateTimeline } from "@/components/ui/StateTimeline";
import { ErrorState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

export default function CommitmentDetailPage() {
  const params = useParams();
  const id = String(params.id);
  const [commitment, setCommitment] = useState<Commitment | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setCommitment(await api.getCommitment(id));
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Not found");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!commitment && !error) return <LoadingSkeleton label="Loading commitment…" />;
  if (error && !commitment) return <ErrorState title="Commitment unavailable" message={error} onRetry={load} />;
  if (!commitment) return null;

  const c = commitment;

  return (
    <div className="space-y-6">
      <DetailHeader c={c} />

      <Card focus>
        <Eyebrow>Rebate cap</Eyebrow>
        <p className="text-3xl font-bold text-ink">{formatCkb(c.rebate_amount_shannons)}</p>
        <div className="mt-4">
          <CommitmentStatusChips commitment={c} />
        </div>
      </Card>

      <SignalGrid c={c} />

      <Card>
        <Eyebrow>Lifecycle</Eyebrow>
        <StateTimeline commitment={c} />
      </Card>

      <Card>
        <Eyebrow>Actions</Eyebrow>
        <CommitmentActions commitment={c} onUpdated={setCommitment} showProbes />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" href={`/buyer/${c.id}`}>
            Buyer view
          </Button>
          <Button variant="secondary" href={`/app/verification/${c.id}`}>
            Verification
          </Button>
          <Button variant="ghost" href="/app/settlements">
            Settlements
          </Button>
        </div>
      </Card>
    </div>
  );
}

function DetailHeader({ c }: { c: Commitment }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Commitment</p>
      <h1 className="text-2xl font-bold text-ink">{c.covered_service}</h1>
      <p className="text-sm text-muted">
        {c.covered_endpoint} · coverage ends {formatTs(c.coverage_end)}
      </p>
    </div>
  );
}

function SignalGrid({ c }: { c: Commitment }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <Eyebrow>Invoice</Eyebrow>
        {c.invoice_hash ? <CopyIdentifier label="Invoice hash" value={c.invoice_hash} /> : <p className="text-sm text-muted">No invoice yet</p>}
      </Card>
      <Card>
        <Eyebrow>Parties</Eyebrow>
        <p className="text-sm">
          Vendor: <strong>{c.vendor_id}</strong>
        </p>
        <p className="text-sm">
          Buyer: <Link href={`/buyer/${c.id}`} className="font-semibold text-primary hover:underline">{c.buyer_id}</Link>
        </p>
      </Card>
    </div>
  );
}