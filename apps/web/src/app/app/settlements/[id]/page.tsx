"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment } from "@/lib/types";
import { isPaidRebate } from "@/lib/types";
import { nervosExplorerTx } from "@/lib/explorer";
import { formatCkb, formatTs } from "@/lib/utils";
import { Card, Eyebrow } from "@/components/ui/Card";
import { CopyIdentifier } from "@/components/ui/CopyIdentifier";
import { ErrorState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function SettlementReceiptPage() {
  const params = useParams();
  const id = String(params.id);
  const [commitment, setCommitment] = useState<Commitment | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setCommitment(await api.getCommitment(id));
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Not found");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!commitment && !error) return <LoadingSkeleton label="Loading receipt…" />;
  if (error && !commitment) return <ErrorState title="Unavailable" message={error} onRetry={load} />;
  if (!commitment) return null;

  const c = commitment;
  const paid = isPaidRebate(c);
  const txUrl = nervosExplorerTx(c.funding_tx_ref);

  return (
    <TaskReceiptWrapper>
      <div className="space-y-6">
        <Link href="/app/settlements" className="text-sm font-semibold text-primary hover:underline">
          ← Settlements
        </Link>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Receipt</p>
          <h1 className="text-3xl font-bold text-ink">{paid ? "Rebate settlement" : "Settlement status"}</h1>
        </div>

        <Card focus>
          <Eyebrow>Amount</Eyebrow>
          <p className="text-3xl font-bold text-ink">{formatCkb(c.rebate_amount_shannons)}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatusBadge tone={paid ? "good" : "warn"}>
              {paid ? "Paid (Fiber PAID + SETTLED)" : "Not paid — live readback required"}
            </StatusBadge>
            <StatusBadge tone="soft">{c.evidence_verdict} evidence</StatusBadge>
          </div>
        </Card>

        <Card>
          <Eyebrow>References</Eyebrow>
          {c.invoice_hash ? <CopyIdentifier value={c.invoice_hash} label="Invoice" full /> : null}
          {txUrl ? (
            <a href={txUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-semibold text-primary">
              View funding transaction
            </a>
          ) : null}
          <p className="mt-3 text-sm text-muted">Updated {formatTs(c.updated_at)} · testnet only</p>
        </Card>
      </div>
    </TaskReceiptWrapper>
  );
}

function TaskReceiptWrapper({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}