"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment, Observation, Verdict } from "@/lib/types";
import { nervosExplorerTx } from "@/lib/explorer";
import { formatTs, shortId } from "@/lib/utils";
import { CommitmentStatusChips } from "@/components/CommitmentStatusChips";
import { CopyIdentifier } from "@/components/ui/CopyIdentifier";
import { Card, Eyebrow } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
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
  const [rawObsOpen, setRawObsOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [c, obs] = await Promise.all([api.getCommitment(id), api.listObservations(id)]);
      setCommitment(c);
      setObservations(obs);
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Not found");
    }
  }, [id]);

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

  if (!commitment && !error) return <LoadingSkeleton label="Loading evidence…" />;
  if (error && !commitment) return <ErrorState title="Unavailable" message={error} onRetry={load} />;
  if (!commitment) return null;

  const c = commitment;
  const txUrl = nervosExplorerTx(c.funding_tx_ref);
  const displayVerdict = verdict?.verdict ?? c.evidence_verdict;
  const reasons = verdict?.reasons ?? [];

  return (
    <div className="space-y-6">
      <VerificationDetailHeader id={id} />
      <Card focus>
        <Eyebrow>Evidence verdict</Eyebrow>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <StatusBadge tone={evidenceTone(displayVerdict)} className="text-sm">
            {displayVerdict}
          </StatusBadge>
          <Button variant="secondary" disabled={busy} onClick={evaluate}>
            {busy ? "Evaluating…" : "Re-evaluate"}
          </Button>
        </div>
        {reasons.length > 0 ? (
          <ul className="mt-4 list-inside list-disc text-sm text-muted">
            {reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted">
            Run evaluate to refresh reason codes from stored observations. Current stored verdict:{" "}
            <strong>{c.evidence_verdict}</strong>.
          </p>
        )}
        <p className="mt-4 text-xs text-muted">
          Probes <code>probe-a</code> and <code>probe-b</code> are separate demonstration processes for this prototype —
          not independent commercial monitoring organizations.
        </p>
      </Card>

      <Card>
        <Eyebrow>Signed observations</Eyebrow>
        <p className="mt-1 text-sm text-muted">
          Human-readable probe results associated with this commitment. Signatures and public keys are shown; private
          keys and preimages are never exposed.
        </p>
        {observations.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No observations yet"
              description="Run the judge demo probes or ingest signed observations before evaluation."
            />
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {observations.map((o) => (
              <li key={o.observation_id} className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">
                      {o.probe_id}{" "}
                      <span className="text-sm font-normal text-muted">· HTTP {o.response_status}</span>
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      Observed {formatTs(o.observed_at)} · latency {o.latency_ms} ms
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Contract {shortId(o.commitment_id)} · endpoint {o.endpoint_id}
                    </p>
                  </div>
                  <CopyIdentifier label="Observation" value={o.observation_id} />
                </div>
                <p className="mt-2 break-all font-mono text-[11px] text-muted">
                  pubkey {o.public_key_hex.slice(0, 16)}… · sig {o.signature_hex.slice(0, 24)}…
                </p>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className="mt-3 text-sm font-semibold text-primary hover:underline"
          onClick={() => setRawObsOpen(!rawObsOpen)}
        >
          {rawObsOpen ? "Hide raw observations" : "Expand raw observations JSON"}
        </button>
        {rawObsOpen ? (
          <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-[#f4f2fc] p-3 text-xs">
            {JSON.stringify(observations, null, 2)}
          </pre>
        ) : null}
      </Card>

      <Card>
        <Eyebrow>Funding & invoice</Eyebrow>
        {c.invoice_hash ? (
          <CopyIdentifier label="Invoice hash" value={c.invoice_hash} full />
        ) : (
          <p className="text-sm text-muted">No invoice hash</p>
        )}
        {txUrl ? (
          <p className="mt-3 text-sm">
            Funding tx:{" "}
            <a href={txUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
              Explorer
            </a>
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted">No funding tx ref on record</p>
        )}
        <div className="mt-4">
          <CommitmentStatusChips commitment={c} />
        </div>
      </Card>

      <Card>
        <button
          type="button"
          className="flex w-full items-center justify-between text-left"
          onClick={() => setRawOpen(!rawOpen)}
        >
          <Eyebrow>Raw commitment JSON</Eyebrow>
          <span className="text-sm text-primary">{rawOpen ? "Hide" : "Expand"}</span>
        </button>
        {rawOpen ? (
          <pre className="mt-3 max-h-96 overflow-auto rounded-lg bg-[#f4f2fc] p-3 text-xs">{JSON.stringify(c, null, 2)}</pre>
        ) : null}
      </Card>
    </div>
  );
}

function VerificationDetailHeader({ id }: { id: string }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Verification</p>
      <h1 className="text-2xl font-bold text-ink">Evidence panel</h1>
      <p className="text-sm text-muted">
        <Link href="/app/verification" className="text-primary hover:underline">
          All commitments
        </Link>
        {" · "}
        {id}
      </p>
    </div>
  );
}
