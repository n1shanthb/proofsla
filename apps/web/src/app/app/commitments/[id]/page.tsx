"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment } from "@/lib/types";
import { isFundedCoverage, isPaidRebate } from "@/lib/types";
import { nervosExplorerTx } from "@/lib/explorer";
import { formatCkb, formatTs } from "@/lib/utils";
import { CommitmentActions } from "@/components/CommitmentActions";
import { CommitmentStatusChips } from "@/components/CommitmentStatusChips";
import { CopyIdentifier } from "@/components/ui/CopyIdentifier";
import { Card, Eyebrow } from "@/components/ui/Card";
import { StateTimeline } from "@/components/ui/StateTimeline";
import { ErrorState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";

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
  const funded = isFundedCoverage(c);
  const paid = isPaidRebate(c);
  const txUrl = nervosExplorerTx(c.funding_tx_ref);

  let coverageLabel = "Not funded";
  if (paid) coverageLabel = "Rebate paid";
  else if (c.fiber_status === "CANCELLED") coverageLabel = "Hold cancelled";
  else if (c.commercial_status === "ACTIVE") coverageLabel = "Coverage active";
  else if (funded) coverageLabel = "Funded coverage";
  else if (c.commercial_status === "UNRESOLVED") coverageLabel = "Unresolved";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Commercial agreement"
        title={c.covered_service}
        description={`${c.covered_endpoint} · decision by ${formatTs(c.decision_deadline)}`}
        actions={
          <>
            <Button variant="secondary" href={`/buyer/${c.id}`}>
              Buyer view
            </Button>
            <Button variant="secondary" href={`/app/verification/${c.id}`}>
              Evidence
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <div className="space-y-4">
          <Card focus className="psla-hero">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Eyebrow>Rebate amount</Eyebrow>
                <p className="mt-1 text-[36px] font-bold tracking-[-1.5px] text-ink">
                  {formatCkb(c.rebate_amount_shannons)}
                </p>
                <p className="mt-1 text-sm text-muted">Asset {c.asset} · network {c.network}</p>
              </div>
              <span className="rounded-md bg-success-bg px-3 py-1.5 text-sm font-semibold text-success">
                {coverageLabel}
              </span>
            </div>
            <div className="mt-5">
              <CommitmentStatusChips commitment={c} />
            </div>
            <p className="mt-4 text-xs text-muted">
              Settlement authority: designated verifier releases preimage only after valid BREACHED within the decision
              window. Recipient node retains cancel capability — architecture is not trustless.
            </p>
          </Card>

          <Card>
            <Eyebrow>Contractual terms</Eyebrow>
            <div className="mt-4 psla-detail-grid">
              <div>
                <span>Coverage start</span>
                <strong>{formatTs(c.coverage_start)}</strong>
              </div>
              <div>
                <span>Coverage end</span>
                <strong>{formatTs(c.coverage_end)}</strong>
              </div>
              <div>
                <span>Decision deadline</span>
                <strong>{formatTs(c.decision_deadline)}</strong>
              </div>
              <div>
                <span>Policy</span>
                <strong>{c.policy_version}</strong>
              </div>
              <div>
                <span>Vendor</span>
                <strong>{c.vendor_id}</strong>
              </div>
              <div>
                <span>Buyer</span>
                <strong>
                  <Link href={`/buyer/${c.id}`} className="text-primary hover:underline">
                    {c.buyer_id}
                  </Link>
                </strong>
              </div>
              <div>
                <span>Expected probes</span>
                <strong>{c.expected_probe_ids.join(", ")} (demo processes)</strong>
              </div>
              <div>
                <span>Commitment ID</span>
                <strong className="font-mono text-xs">{c.id}</strong>
              </div>
            </div>
          </Card>

          <Card>
            <Eyebrow>Fiber & funding references</Eyebrow>
            <div className="mt-3 space-y-3">
              {c.invoice_hash ? (
                <CopyIdentifier label="Invoice hash (Fiber payment id)" value={c.invoice_hash} full />
              ) : (
                <p className="text-sm text-muted">No invoice hash yet</p>
              )}
              {txUrl ? (
                <p className="text-sm">
                  On-chain funding tx:{" "}
                  <a href={txUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
                    Explorer
                  </a>
                  <span className="text-muted"> — distinct from off-chain Fiber settlement</span>
                </p>
              ) : (
                <p className="text-sm text-muted">No funding tx ref on record</p>
              )}
              {c.channel_id ? <CopyIdentifier label="Channel" value={c.channel_id} /> : null}
            </div>
          </Card>

          <Card>
            <Eyebrow>Contextual actions</Eyebrow>
            <div className="mt-3">
              <CommitmentActions commitment={c} onUpdated={setCommitment} showProbes />
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <Eyebrow>Lifecycle</Eyebrow>
            <StateTimeline commitment={c} />
          </Card>
          <Card>
            <Eyebrow>Evidence summary</Eyebrow>
            <p className="mt-2 text-2xl font-bold text-ink">{c.evidence_verdict}</p>
            <p className="mt-1 text-sm text-muted">
              Re-evaluate and inspect signed observations on the verification panel.
            </p>
            <div className="mt-4">
              <Button variant="secondary" href={`/app/verification/${c.id}`}>
                Open evidence panel
              </Button>
            </div>
            {paid ? (
              <div className="mt-4">
                <Button href={`/app/settlements/${c.id}`}>View settlement receipt</Button>
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
