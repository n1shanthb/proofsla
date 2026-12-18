"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment, ReconcileResult } from "@/lib/types";
import { isPaidRebate } from "@/lib/types";
import { nervosExplorerTx } from "@/lib/explorer";
import { isRecordedHostMode } from "@/lib/runtime";
import { formatCkb, formatTs } from "@/lib/utils";
import { Card, Eyebrow } from "@/components/ui/Card";
import { CopyIdentifier } from "@/components/ui/CopyIdentifier";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function SettlementReceiptPage() {
  const params = useParams();
  const id = String(params.id);
  const [commitment, setCommitment] = useState<Commitment | null>(null);
  const [reconcile, setReconcile] = useState<ReconcileResult | null>(null);
  const [busy, setBusy] = useState(false);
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

  async function runReconcile() {
    if (busy) return;
    setBusy(true);
    try {
      setReconcile(await api.reconcile(id));
      setCommitment(await api.getCommitment(id));
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Reconcile failed");
    } finally {
      setBusy(false);
    }
  }

  if (!commitment && !error) return <LoadingSkeleton label="Loading receipt…" />;
  if (error && !commitment) return <ErrorState title="Unavailable" message={error} onRetry={load} />;
  if (!commitment) return null;

  const c = commitment;
  const paid = isPaidRebate(c);
  const recorded = isRecordedHostMode();
  const txUrl = nervosExplorerTx(c.funding_tx_ref);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Financial receipt"
        title={paid ? "Rebate settlement" : "Settlement status"}
        description="On-chain funding reference is distinct from the off-chain Fiber payment identifier."
        actions={
          <Link href="/app/settlements" className="text-sm font-semibold text-primary hover:underline">
            ← Settlements
          </Link>
        }
      />

      <Card focus className="mx-auto max-w-3xl overflow-hidden !p-0">
        <div className="border-b border-border bg-[#faf9ff] px-6 py-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Eyebrow>Amount</Eyebrow>
              <p className="mt-1 text-[36px] font-bold tracking-[-1.5px] text-ink">
                {formatCkb(c.rebate_amount_shannons)}
              </p>
              <p className="text-sm text-muted">Asset {c.asset}</p>
            </div>
            <StatusBadge tone={paid ? "good" : "warn"} className="text-sm">
              {paid
                ? recorded
                  ? "Recorded: receiver-confirmed Paid"
                  : "Receiver-confirmed Paid"
                : recorded
                  ? "Not paid in this recording"
                  : "Not paid — live readback required"}
            </StatusBadge>
          </div>
        </div>

        <div className="grid gap-0 sm:grid-cols-2">
          <ReceiptCell label="Sender (vendor)" value={c.vendor_id} />
          <ReceiptCell label="Recipient (buyer)" value={c.buyer_id} />
          <ReceiptCell label="Commitment" value={c.id} mono />
          <ReceiptCell label="Evidence verdict" value={c.evidence_verdict} />
          <ReceiptCell label="Commercial status" value={c.commercial_status} />
          <ReceiptCell label="Fiber status" value={c.fiber_status} />
          <ReceiptCell label="Updated" value={formatTs(c.updated_at)} />
          <ReceiptCell label="Settlement attempts" value={String(c.settlement_attempted)} />
        </div>

        <div className="space-y-3 border-t border-border px-6 py-5">
          {c.invoice_hash ? (
            <CopyIdentifier label="Fiber invoice / payment id" value={c.invoice_hash} full />
          ) : (
            <p className="text-sm text-muted">No Fiber invoice hash</p>
          )}
          {txUrl ? (
            <p className="text-sm">
              On-chain funding tx:{" "}
              <a href={txUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
                Open explorer
              </a>
            </p>
          ) : (
            <p className="text-sm text-muted">No on-chain funding tx ref (channel funding may predate this commitment)</p>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <Button variant="secondary" disabled={busy} onClick={runReconcile}>
              {busy ? "Reconciling…" : recorded ? "Show recorded reconciliation" : "Reconcile (no second payment)"}
            </Button>
            <Button variant="ghost" href={`/app/commitments/${c.id}`}>
              Commitment
            </Button>
          </div>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {recorded ? (
            <p className="text-xs text-muted">
              Recorded replay of a stored result. This site does not contact Fiber; it cannot start, repeat or reverse a
              payment.
            </p>
          ) : null}
          {reconcile ? (
            <div className="rounded-lg bg-primary-soft/50 p-3 text-sm text-muted">
              <p>
                second_payment_created:{" "}
                <strong className="text-ink">{String(reconcile.second_payment_created)}</strong>
              </p>
              <p>
                Fiber {reconcile.fiber_status} · commercial {reconcile.commercial_status}
              </p>
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

function ReceiptCell({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="border-b border-border px-6 py-4 sm:odd:border-r">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-sm font-semibold text-ink ${mono ? "break-all font-mono text-xs" : ""}`}>{value}</p>
    </div>
  );
}
