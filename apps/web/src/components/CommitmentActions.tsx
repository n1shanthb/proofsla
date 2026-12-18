"use client";

import { useState } from "react";
import type { Commitment, Verdict } from "@/lib/types";
import { isFundedCoverage, isPaidRebate } from "@/lib/types";
import { api, ApiError } from "@/lib/api";
import { isRecordedHostMode } from "@/lib/runtime";
import { Button } from "@/components/ui/Button";

export function CommitmentActions({
  commitment,
  onUpdated,
  showProbes = false,
}: {
  commitment: Commitment;
  onUpdated: (c: Commitment) => void;
  showProbes?: boolean;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);

  async function run(label: string, fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(label);
    setError(null);
    try {
      const result = await fn();
      if (result && typeof result === "object" && "id" in (result as Commitment)) {
        onUpdated(result as Commitment);
      } else if (result && typeof result === "object" && "verdict" in (result as Verdict)) {
        setVerdict(result as Verdict);
        const refreshed = await api.getCommitment(commitment.id);
        onUpdated(refreshed);
      } else {
        const refreshed = await api.getCommitment(commitment.id);
        onUpdated(refreshed);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.body : e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(null);
    }
  }

  const c = commitment;
  if (isRecordedHostMode()) {
    return (
      <p className="rounded-lg border border-border bg-primary-soft/60 px-3 py-2 text-sm text-muted">
        <strong className="text-ink">Recorded evidence, read-only.</strong> Funding, settlement and cancellation are
        disabled on the public host. Nothing here sends a payment.
      </p>
    );
  }
  const canFund = c.commercial_status === "DRAFT" && (c.fiber_status === "NONE" || c.fiber_status === "OPEN");
  const canActivate = isFundedCoverage(c) && c.commercial_status === "FUNDED";
  const canEvaluate = c.commercial_status === "ACTIVE" && c.evidence_verdict === "UNKNOWN";
  const canSettle = c.commercial_status === "ACTIVE" && c.evidence_verdict === "BREACHED";
  const canCancel = c.commercial_status === "ACTIVE" && c.evidence_verdict === "HEALTHY";
  const canReconcile = c.commercial_status === "UNRESOLVED" || isPaidRebate(c);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {canFund ? (
          <Button disabled={!!busy} onClick={() => run("fund", () => api.fund(c.id))}>
            {busy === "fund" ? "Funding…" : "Fund hold"}
          </Button>
        ) : null}
        {canActivate ? (
          <Button disabled={!!busy} onClick={() => run("activate", () => api.activate(c.id))}>
            {busy === "activate" ? "Activating…" : "Activate coverage"}
          </Button>
        ) : null}
        <Button variant="secondary" disabled={!!busy} onClick={() => run("refresh", () => api.refresh(c.id))}>
          {busy === "refresh" ? "Refreshing…" : "Refresh Fiber"}
        </Button>
        {canEvaluate ? (
          <Button disabled={!!busy} onClick={() => run("evaluate", () => api.evaluate(c.id))}>
            {busy === "evaluate" ? "Evaluating…" : "Evaluate evidence"}
          </Button>
        ) : null}
        {showProbes && c.commercial_status === "ACTIVE" ? (
          <>
            <Button
              variant="secondary"
              disabled={!!busy}
              onClick={() => run("probes-outage", () => api.runProbes(c.id, "outage"))}
            >
              Run probes (outage)
            </Button>
            <Button
              variant="secondary"
              disabled={!!busy}
              onClick={() => run("probes-healthy", () => api.runProbes(c.id, "healthy"))}
            >
              Run probes (healthy)
            </Button>
            <Button
              variant="secondary"
              disabled={!!busy}
              onClick={() => run("probes-conflict", () => api.runProbes(c.id, "conflict"))}
            >
              Run probes (conflict)
            </Button>
          </>
        ) : null}
        {canSettle ? (
          <Button disabled={!!busy} onClick={() => run("settle", () => api.settle(c.id))}>
            {busy === "settle" ? "Settling…" : "Authorize settlement"}
          </Button>
        ) : null}
        {canCancel ? (
          <Button variant="danger" disabled={!!busy} onClick={() => run("cancel", () => api.cancel(c.id))}>
            {busy === "cancel" ? "Cancelling…" : "Cancel hold"}
          </Button>
        ) : null}
        {canReconcile ? (
          <Button variant="secondary" disabled={!!busy} onClick={() => run("reconcile", () => api.reconcile(c.id))}>
            {busy === "reconcile" ? "Reconciling…" : "Reconcile"}
          </Button>
        ) : null}
      </div>
      {verdict ? (
        <p className="text-sm text-muted">
          Last verdict: <strong className="text-ink">{verdict.verdict}</strong>
          {verdict.reasons.length ? ` — ${verdict.reasons.join("; ")}` : null}
        </p>
      ) : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}