"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment, Verdict } from "@/lib/types";
import { isPaidRebate, isFundedCoverage } from "@/lib/types";
import { formatCkb, formatTs } from "@/lib/utils";
import { Card, Eyebrow } from "@/components/ui/Card";
import { CommitmentStatusChips } from "@/components/CommitmentStatusChips";
import { Button } from "@/components/ui/Button";
import { ErrorState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function BuyerCommitmentPage() {
  const params = useParams();
  const id = String(params.id);
  const [commitment, setCommitment] = useState<Commitment | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setCommitment(await api.getCommitment(id));
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Failed to load");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function verify() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.refresh(id);
      const v = await api.evaluate(id);
      setVerdict(v);
      setCommitment(await api.getCommitment(id));
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Verification failed");
    } finally {
      setBusy(false);
    }
  }

  if (!commitment && !error) return <LoadingSkeleton label="Loading buyer view…" />;
  if (error && !commitment) return <ErrorState title="Unavailable" message={error} onRetry={load} />;
  if (!commitment) return null;

  const c = commitment;
  const payoutLabel = isPaidRebate(c)
    ? "Rebate paid"
    : c.evidence_verdict === "BREACHED"
      ? "Breach confirmed — settlement may proceed"
      : isFundedCoverage(c)
        ? "Funded — awaiting evaluation"
        : "Not payable yet";

  return (
    <BuyerPageShell>
      <div className="mx-auto max-w-2xl space-y-6 p-6 md:p-10">
        <Link href={`/app/commitments/${id}`} className="text-sm font-semibold text-primary hover:underline">
          ← Vendor detail
        </Link>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Buyer</p>
          <h1 className="text-3xl font-bold text-ink">{c.buyer_id}</h1>
          <p className="text-muted">{formatCkb(c.rebate_amount_shannons)} max rebate · {c.covered_service}</p>
        </div>

        <Card focus>
          <Eyebrow>Payout status</Eyebrow>
          <p className="mt-2 text-lg font-semibold text-ink">{payoutLabel}</p>
          <div className="mt-4">
            <CommitmentStatusChips commitment={c} />
          </div>
          {isPaidRebate(c) ? (
            <p className="mt-3 text-sm text-muted">
              Fiber reports PAID with commercial SETTLED — see{" "}
              <Link href={`/app/settlements/${c.id}`} className="text-primary hover:underline">
                settlement receipt
              </Link>
              .
            </p>
          ) : null}
        </Card>

        <Card>
          <Eyebrow>Verify coverage</Eyebrow>
          <p className="mt-2 text-sm text-muted">
            Refreshes Fiber readback and re-evaluates signed demo probe evidence within the decision window.
          </p>
          <Button className="mt-4" disabled={busy} onClick={verify}>
            {busy ? "Verifying…" : "Verify"}
          </Button>
          {verdict ? (
            <div className="mt-4 rounded-lg bg-primary-soft/40 p-3 text-sm">
              <StatusBadge tone={verdict.verdict === "BREACHED" ? "bad" : verdict.verdict === "HEALTHY" ? "good" : "warn"}>
                {verdict.verdict}
              </StatusBadge>
              <ul className="mt-2 list-inside list-disc text-muted">
                {verdict.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
        </Card>

        <p className="text-xs text-muted">Decision deadline {formatTs(c.decision_deadline)} · testnet only</p>
      </div>
    </BuyerPageShell>
  );
}

function BuyerPageShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_80%_0,#e8e4ff_0,transparent_48%),#f5f4fc]">{children}</main>
  );
}