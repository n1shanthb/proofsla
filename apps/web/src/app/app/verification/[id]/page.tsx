"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment, Observation, Verdict } from "@/lib/types";
import { recordedEvents } from "@/lib/recorded-api";
import { isRecordedHostMode } from "@/lib/runtime";
import { FundingTxLink } from "@/components/ui/FundingTxLink";
import { formatTs, shortId } from "@/lib/utils";
import { CommitmentStatusChips } from "@/components/CommitmentStatusChips";
import { CopyIdentifier } from "@/components/ui/CopyIdentifier";
import { Card, Eyebrow } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { StatusBadge, evidenceTone } from "@/components/ui/StatusBadge";

export default function VerificationDetailPage() {
  const params = useParams();
  const id = String(params.id);
  const [commitment, setCommitment] = useState<Commitment | null>(null);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rawOpen, setRawOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const recorded = isRecordedHostMode();
  const [evaluatedAt, setEvaluatedAt] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [c, obs] = await Promise.all([api.getCommitment(id), api.listObservations(id)]);
      setCommitment(c);
      setObservations(obs);
      if (recorded) {
        // Stored verdict and evaluation time from the original run; nothing is re-evaluated.
        setVerdict(await api.evaluate(id));
        const evaluated = (await recordedEvents(id)).filter((e) => e.kind === "evaluated");
        setEvaluatedAt(evaluated.length ? evaluated[evaluated.length - 1].created_at : null);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Not found");
    }
  }, [id, recorded]);

  useEffect(() => {
    void load();
  }, [load]);

  async function evaluate() {
    if (busy) return;
    setBusy(true);
    try {
      const v = await api.evaluate(id);
      setVerdict(v);
      const [c, obs] = await Promise.all([api.getCommitment(id), api.listObservations(id)]);
      setCommitment(c);
      setObservations(obs);
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Evaluate failed");
    } finally {
      setBusy(false);
    }
  }

  const byProbe = useMemo(() => {
    const map = new Map<string, Observation[]>();
    for (const o of observations) {
      const list = map.get(o.probe_id) ?? [];
      list.push(o);
      map.set(o.probe_id, list);
    }
    return map;
  }, [observations]);

  if (!commitment && !error) return <LoadingSkeleton label="Loading evidence…" />;
  if (error && !commitment) return <ErrorState title="Unavailable" message={error} onRetry={load} />;
  if (!commitment) return null;

  const c = commitment;
  const displayVerdict = verdict?.verdict ?? c.evidence_verdict;
  const reasons = verdict?.reasons ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Verification"
        title="Evidence chain"
        description={`Commitment ${id} · demo probes are not commercial monitors`}
        actions={
          <Button variant="secondary" href={`/app/commitments/${id}`}>
            Commitment
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {["probe-a", "probe-b"].map((probeId) => {
              const list = byProbe.get(probeId) ?? [];
              const latest = list[list.length - 1];
              return (
                <Card key={probeId} focus={!!latest}>
                  <Eyebrow>Demo process · {probeId}</Eyebrow>
                  {latest ? (
                    <>
                      <p className="mt-2 text-lg font-semibold text-ink">HTTP {latest.response_status}</p>
                      <p className="text-sm text-muted">
                        {latest.observed_at ? formatTs(latest.observed_at) : "Time not kept in this artifact"}
                        {latest.latency_ms >= 0 ? ` · ${latest.latency_ms} ms` : ""}
                      </p>
                      <p className="mt-2 text-xs text-muted">{list.length} observation(s)</p>
                      {latest.signature_hex ? (
                        <>
                          <p className="mt-3 break-all font-mono text-[10px] text-muted">
                            sig {latest.signature_hex.slice(0, 28)}…
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            Signature present (Ed25519 hex). The backend validated it on ingest; this page does not
                            re-verify it.
                          </p>
                        </>
                      ) : (
                        <p className="mt-3 text-xs text-muted">
                          The sanitized scripted-run artifact keeps probe, HTTP status and observation id only. Open
                          the 15 Dec capture commitments for full signatures.
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="mt-3 text-sm text-muted">No observations from this probe yet.</p>
                  )}
                </Card>
              );
            })}
          </div>

          <Card>
            <div className="flex items-center justify-center gap-2 py-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <span className="h-px flex-1 bg-border" />
              Observations → policy
              <span className="h-px flex-1 bg-border" />
            </div>
            <Eyebrow>Policy evaluation</Eyebrow>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <StatusBadge tone={evidenceTone(displayVerdict)} className="text-sm">
                {displayVerdict}
              </StatusBadge>
              {recorded ? (
                <span className="text-xs text-muted">
                  Evaluated at {evaluatedAt ? formatTs(evaluatedAt) : "— (time not kept in this artifact)"} · policy{" "}
                  {c.policy_version}
                </span>
              ) : (
                <Button variant="secondary" disabled={busy} onClick={evaluate}>
                  {busy ? "Evaluating…" : "Re-evaluate"}
                </Button>
              )}
            </div>
            {reasons.length > 0 ? (
              <ul className="mt-4 list-inside list-disc text-sm text-muted">
                {reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted">
                {recorded ? "No reason codes were kept for this record." : "Run evaluate to refresh reason codes."}{" "}
                Stored verdict: <strong>{c.evidence_verdict}</strong>.
              </p>
            )}
          </Card>

          <Card>
            <Eyebrow>All signed observations</Eyebrow>
            {observations.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  title="No observations yet"
                  description="Run judge demo probes or ingest signed observations before evaluation."
                />
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {observations.map((o) => (
                  <li key={o.observation_id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                    <div>
                      <p className="font-semibold text-ink">
                        {o.probe_id} · HTTP {o.response_status}
                      </p>
                      <p className="text-xs text-muted">
                        {o.observed_at ? formatTs(o.observed_at) : "time not recorded"}
                        {o.latency_ms >= 0 ? ` · ${o.latency_ms} ms` : ""} · {shortId(o.commitment_id, 6)}
                        {o.signature_hex ? ` · sig ${o.signature_hex.slice(0, 12)}…` : ""}
                      </p>
                    </div>
                    <CopyIdentifier label="Obs" value={o.observation_id} />
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="mt-3 text-sm font-semibold text-primary hover:underline"
              onClick={() => setRawOpen(!rawOpen)}
            >
              {rawOpen ? "Hide technical JSON" : "Expand technical details"}
            </button>
            {rawOpen ? (
              <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-[#f4f2fc] p-3 text-xs">
                {JSON.stringify({ commitment: c, observations, verdict }, null, 2)}
              </pre>
            ) : null}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <Eyebrow>Evidence verdict</Eyebrow>
            <p className="mt-2 text-3xl font-bold text-ink">{displayVerdict}</p>
            <div className="mt-4">
              <CommitmentStatusChips commitment={c} />
            </div>
          </Card>
          <Card>
            <Eyebrow>Invoice & funding</Eyebrow>
            {c.invoice_hash ? <CopyIdentifier label="Invoice hash" value={c.invoice_hash} full /> : <p className="text-sm text-muted">No invoice</p>}
            <div className="mt-3">
              <FundingTxLink fundingRef={c.funding_tx_ref} />
            </div>
            <p className="mt-4 text-xs text-muted">
              <Link href={`/buyer/${id}`} className="text-primary hover:underline">
                Buyer certificate
              </Link>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
