"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment, Verdict } from "@/lib/types";
import { isPaidRebate, isFundedCoverage } from "@/lib/types";
import { formatCkb, formatTs } from "@/lib/utils";
import { isRecordedHostMode } from "@/lib/runtime";
import { recordedEvents, type RecordedEvent } from "@/lib/recorded-api";
import { Card, Eyebrow } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function BuyerCommitmentPage() {
  const params = useParams();
  const id = String(params.id);
  const [commitment, setCommitment] = useState<Commitment | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [verifiedAt, setVerifiedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recorded = isRecordedHostMode();
  const [events, setEvents] = useState<RecordedEvent[]>([]);

  const load = useCallback(async () => {
    setError(null);
    try {
      setCommitment(await api.getCommitment(id));
      if (recorded) setEvents(await recordedEvents(id));
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Failed to load");
    }
  }, [id, recorded]);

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
      setVerifiedAt(new Date().toISOString());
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
  const primary = primaryResult(c);
  const evaluated = events.filter((e) => e.kind === "evaluated");
  const evaluatedAt = evaluated.length ? evaluated[evaluated.length - 1].created_at : null;
  const receivedAt = events.find((e) => e.kind === "funded_received")?.created_at ?? null;
  const paidAt = events.find((e) => e.kind === "settled_paid")?.created_at ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Buyer certificate"
        title="Your service commitment"
        description="Independently verifiable financial commitment — claims follow backend Fiber and evidence state."
        actions={
          <Button variant="secondary" href={`/app/verification/${c.id}`}>
            Inspect proof
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,1fr)]">
        <div className="space-y-4">
          <Card focus className="psla-hero">
            <Eyebrow>
              {c.covered_service} · {c.vendor_id}
            </Eyebrow>
            <p className="mt-2 text-[40px] font-bold tracking-[-1.5px] text-ink">
              {formatCkb(c.rebate_amount_shannons)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <p className="text-sm text-muted">Capped contractual rebate</p>
              <StatusBadge tone={primary.tone}>{primary.label}</StatusBadge>
            </div>
            <div className="mt-5 h-px bg-border" />
            <h2 className="mt-5 text-xl font-semibold text-ink">{primary.headline}</h2>
            <p className="mt-2 text-sm text-muted">{primary.detail}</p>
            <div className="mt-5 psla-detail-grid">
              <div>
                <span>Coverage period</span>
                <strong>
                  {formatTs(c.coverage_start)} → {formatTs(c.coverage_end)}
                </strong>
              </div>
              <div>
                <span>Contractual trigger</span>
                <strong>availability-v1 breach (signed probes)</strong>
              </div>
              <div>
                <span>Settlement authority</span>
                <strong>Designated verifier (scoped preimage)</strong>
              </div>
              <div>
                <span>Buyer identity</span>
                <strong>{c.buyer_id}</strong>
              </div>
            </div>
          </Card>

          <Card>
            <h2 className="text-lg font-semibold text-ink">What happens if service fails?</h2>
            <ul className="mt-4">
              <TimelineItem done={isFundedCoverage(c) || isPaidRebate(c) || c.fiber_status === "CANCELLED"} title="Funding verified" detail="Receiver reports Received" />
              <TimelineItem
                done={c.evidence_verdict !== "UNKNOWN" || isPaidRebate(c)}
                title="Contractual condition evaluated"
                detail="Signed evidence required"
              />
              <TimelineItem
                done={isPaidRebate(c)}
                title="Compensation confirmed"
                detail="Read back receiver Paid"
              />
            </ul>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <Eyebrow>Verification summary</Eyebrow>
            <div className="mt-3 space-y-2 text-sm text-muted">
              <p>
                Fiber: <strong className="text-ink">{c.fiber_status}</strong>
              </p>
              <p>
                Commercial: <strong className="text-ink">{c.commercial_status}</strong>
              </p>
              <p>
                Evidence: <strong className="text-ink">{verdict?.verdict ?? c.evidence_verdict}</strong>
              </p>
              {recorded ? (
                <>
                  {receivedAt ? (
                    <p>
                      Funding Received (recorded): <strong className="text-ink">{formatTs(receivedAt)}</strong>
                    </p>
                  ) : null}
                  <p>
                    Evidence evaluated (recorded):{" "}
                    <strong className="text-ink">{evaluatedAt ? formatTs(evaluatedAt) : "time not kept in this artifact"}</strong>
                  </p>
                  {paidAt ? (
                    <p>
                      Receiver Paid (recorded): <strong className="text-ink">{formatTs(paidAt)}</strong>
                    </p>
                  ) : null}
                  {verifiedAt ? (
                    <p data-testid="replay-viewed-at">
                      Replay viewed at: <strong className="text-ink">{formatTs(verifiedAt)}</strong>
                    </p>
                  ) : null}
                </>
              ) : (
                <p>
                  Verified at:{" "}
                  <strong className="text-ink">{verifiedAt ? formatTs(verifiedAt) : "Not run this session"}</strong>
                </p>
              )}
            </div>
            {verdict?.reasons?.length ? (
              <ul className="mt-3 list-inside list-disc text-sm text-muted">
                {verdict.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : null}
            <div className="mt-5">
              <Button disabled={busy} onClick={verify}>
                {busy ? "Verifying…" : recorded ? "Show recorded verification →" : "Verify commitment →"}
              </Button>
            </div>
            {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
            <p className="mt-4 text-xs text-muted">
              {recorded
                ? "Replays the stored verdict; it does not query Fiber or re-run the policy."
                : "Cached UI state is not live network state. Verify refreshes Fiber and re-evaluates stored observations."}
            </p>
            {isPaidRebate(c) ? (
              <div className="mt-4">
                <Link href={`/app/settlements/${c.id}`} className="text-sm font-semibold text-primary hover:underline">
                  Open settlement receipt →
                </Link>
              </div>
            ) : null}
          </Card>
          <Card>
            <Eyebrow>Technical breakdown</Eyebrow>
            <div className="mt-3 space-y-1.5 text-xs text-muted">
              <p>Commercial · {c.commercial_status}</p>
              <p>Fiber · {c.fiber_status}</p>
              <p>Evidence · {c.evidence_verdict}</p>
              <p>Decision deadline · {formatTs(c.decision_deadline)}</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function primaryResult(c: Commitment): {
  label: string;
  tone: "good" | "warn" | "bad" | "soft";
  headline: string;
  detail: string;
} {
  if (isPaidRebate(c)) {
    return {
      label: "Compensation paid",
      tone: "good",
      headline: "Rebate confirmed by receiver Paid.",
      detail: "Fiber PAID with commercial SETTLED. Open the settlement receipt for identifiers.",
    };
  }
  if (c.fiber_status === "CANCELLED" || c.commercial_status === "CANCELLED") {
    return {
      label: "Healthy cancellation",
      tone: "soft",
      headline: "Hold cancelled after healthy evidence.",
      detail: "Capacity restoration requires cancel response readback — not assumed from expiry alone.",
    };
  }
  if (c.commercial_status === "UNRESOLVED") {
    return {
      label: "Unresolved evidence",
      tone: "warn",
      headline: "Outcome remains unresolved.",
      detail: "Conflicting, stale, or incomplete evidence never authorizes settlement.",
    };
  }
  if (c.evidence_verdict === "BREACHED") {
    return {
      label: "Qualifying breach",
      tone: "bad",
      headline: "Policy reports a qualifying breach.",
      detail: "Compensation follows settlement authorization and receiver Paid confirmation.",
    };
  }
  if (isFundedCoverage(c)) {
    return {
      label: "Funded coverage",
      tone: "good",
      headline: "Backed before service begins.",
      detail: "Conditional payment is held at the receiving node. It is not a completed payout.",
    };
  }
  return {
    label: "Funding not established",
    tone: "warn",
    headline: "Funding is not yet established.",
    detail: "Open invoices are not funded coverage. Wait for Fiber Received.",
  };
}

function TimelineItem({ done, title, detail }: { done: boolean; title: string; detail: string }) {
  return (
    <li className="relative border-l-2 border-[#ddd6fe] pb-5 pl-[18px] last:border-transparent last:pb-0">
      <span
        className={`absolute -left-[9px] top-1 h-3 w-3 rounded-full border-[3px] border-white ${
          done ? "bg-success" : "bg-[#a78bfa]"
        }`}
      />
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="text-xs text-muted">{detail}</p>
    </li>
  );
}
