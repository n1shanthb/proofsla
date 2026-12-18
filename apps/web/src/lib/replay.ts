/**
 * Guided replay model for the 15 Dec 2026 judge-demo capture.
 *
 * Every step is derived from a stored event, observation or final commitment
 * readback in the capture file. Nothing here creates timestamps, hashes,
 * signatures or intermediate events; when the record lacks a fact, the step says so.
 */
import type { CaptureScenario, RecordedEvent } from "./recorded-api";
import type { Observation } from "./types";
import { formatCkb, formatTs } from "./utils";

export type ScenarioId = "A" | "B" | "C" | "D";
export type NodeKey = "vendor" | "hold" | "verifier" | "buyer";
export type Tone = "idle" | "active" | "good" | "warn" | "bad" | "neutral";
export type ConnectorState = "idle" | "flow" | "done" | "stopped";

export type NodeState = { status: string; tone: Tone };

export type ReplayFact = { label: string; value: string; mono?: boolean };

export type ReplayStep = {
  key: string;
  at: string | null;
  title: string;
  detail: string;
  focus: NodeKey;
  nodes: Partial<Record<NodeKey, NodeState>>;
  connectors?: Partial<Record<0 | 1 | 2, ConnectorState>>;
  /** Animated 1 CKB token on a connector segment during this step. */
  token?: { seg: 0 | 2; label: string };
  facts?: ReplayFact[];
  observations?: Observation[];
};

export type ReplayOutcome = {
  headline: string;
  explanation: string;
  amount: string;
  outcomeLabel: string;
  tone: "good" | "warn" | "neutral";
  receipt: boolean;
};

export const SCENARIO_CARDS: {
  id: ScenarioId;
  title: string;
  summary: string;
  outcome: string;
  tone: "good" | "warn" | "neutral";
}[] = [
  { id: "A", title: "Qualifying breach", summary: "Signed HTTP 503s → BREACHED → receiver Paid", outcome: "1 CKB paid", tone: "good" },
  { id: "B", title: "Healthy service", summary: "Signed HTTP 200s → HEALTHY → hold cancelled", outcome: "No payout", tone: "neutral" },
  { id: "C", title: "Conflicting evidence", summary: "503 vs 200 → UNKNOWN → nothing settles", outcome: "No payout", tone: "warn" },
  { id: "D", title: "Retry & reconcile", summary: "Paid, retried, reconciled", outcome: "No second payment", tone: "good" },
];

export const INITIAL_NODES: Record<NodeKey, NodeState> = {
  vendor: { status: "Ready to commit", tone: "idle" },
  hold: { status: "No hold yet", tone: "idle" },
  verifier: { status: "Waiting for evidence", tone: "idle" },
  buyer: { status: "Awaiting outcome", tone: "idle" },
};

function clock(at: string | null): string {
  return at ? formatTs(at) : "—";
}

function events(s: CaptureScenario, kind: string): RecordedEvent[] {
  return s.events.filter((e) => e.kind === kind);
}

function str(v: unknown): string {
  return typeof v === "string" ? v : v === undefined || v === null ? "—" : String(v);
}

function observationSummary(obs: Observation[]): string {
  const byProbe = new Map<string, number[]>();
  for (const o of obs) byProbe.set(o.probe_id, [...(byProbe.get(o.probe_id) ?? []), o.response_status]);
  return [...byProbe.entries()].map(([p, statuses]) => `${p}: HTTP ${statuses.join(", ")}`).join(" · ");
}

export function buildSteps(id: ScenarioId, s: CaptureScenario): ReplayStep[] {
  const c = s.commitment;
  const amount = formatCkb(c.rebate_amount_shannons);
  const steps: ReplayStep[] = [];

  const created = events(s, "created")[0];
  if (created) {
    steps.push({
      key: "created",
      at: created.created_at,
      title: "Commitment created",
      detail: `${c.vendor_id} commits a ${amount} rebate to ${c.buyer_id} for ${c.covered_service}. Coverage ${clock(
        c.coverage_start,
      )} → ${clock(c.coverage_end)}, decision deadline ${clock(c.decision_deadline)}, policy ${c.policy_version}.`,
      focus: "vendor",
      nodes: { vendor: { status: `Commits ${amount}`, tone: "active" } },
      facts: [
        { label: "Commitment", value: c.id, mono: true },
        { label: "Rebate", value: amount },
      ],
    });
  }

  const open = events(s, "invoice_open")[0];
  if (open) {
    steps.push({
      key: "invoice_open",
      at: open.created_at,
      title: "Hold invoice opened — not yet funded",
      detail:
        "The buyer's Fiber node issues a hold invoice whose payment hash comes from a preimage held by the verifier. Status Open does not mean funded.",
      focus: "hold",
      nodes: { hold: { status: "Invoice Open · not funded", tone: "warn" } },
      facts: [{ label: "Payment hash", value: str(open.detail.payment_hash), mono: true }],
    });
  }

  const sent = events(s, "send_payment_submitted")[0];
  if (sent) {
    steps.push({
      key: "send_payment_submitted",
      at: sent.created_at,
      title: `Vendor sends ${amount} into the conditional hold`,
      detail: `The vendor's node pays the invoice. The ${amount} is locked in the channel as a conditional payment — it is not the buyer's yet.`,
      focus: "vendor",
      nodes: { vendor: { status: `Sent ${amount}`, tone: "active" } },
      connectors: { 0: "flow" },
      token: { seg: 0, label: amount },
    });
  }

  const received = events(s, "funded_received")[0];
  if (received) {
    steps.push({
      key: "funded_received",
      at: received.created_at,
      title: "Receiver reports Received — coverage is funded",
      detail: `The buyer's node reads back Received. Only now does ProofSLA count the ${amount} as funded coverage.`,
      focus: "hold",
      nodes: {
        vendor: { status: `${amount} committed`, tone: "neutral" },
        hold: { status: `Received · ${amount} held`, tone: "good" },
      },
      connectors: { 0: "done" },
    });
  }

  const activated = events(s, "coverage_activated")[0];
  if (activated) {
    steps.push({
      key: "coverage_activated",
      at: activated.created_at,
      title: "Coverage window active",
      detail: `Covered endpoint: ${c.covered_endpoint} (the operator's controlled demo service).`,
      focus: "verifier",
      nodes: { verifier: { status: "Watching endpoint", tone: "active" } },
      connectors: { 1: "flow" },
    });
  }

  if (s.observations.length) {
    const sorted = [...s.observations].sort((a, b) => a.observed_at.localeCompare(b.observed_at));
    const statuses = new Set(sorted.map((o) => o.response_status));
    const mixed = statuses.size > 1;
    steps.push({
      key: "observations",
      at: sorted[0].observed_at,
      title: `${sorted.length} signed observations from two demo probes`,
      detail: `${observationSummary(sorted)}. Each observation is Ed25519-signed by its probe's key.${
        mixed ? " The probes disagree." : ""
      }`,
      focus: "verifier",
      nodes: {
        verifier: {
          status: mixed ? "Probes disagree" : `${sorted.length} × HTTP ${sorted[0].response_status}`,
          tone: mixed ? "warn" : sorted[0].response_status >= 500 ? "bad" : "good",
        },
      },
      observations: sorted,
    });
  }

  const evaluated = events(s, "evaluated");
  if (evaluated.length) {
    const first = evaluated[0];
    const verdict = str(first.detail.verdict);
    const reasons = Array.isArray(first.detail.reasons) ? (first.detail.reasons as string[]).join(", ") : "—";
    steps.push({
      key: "evaluated",
      at: first.created_at,
      title: `Policy verdict: ${verdict}`,
      detail: `${c.policy_version} returned ${verdict} (${reasons}).${
        evaluated.length > 1 ? ` The record holds ${evaluated.length} evaluations, all ${verdict}.` : ""
      }`,
      focus: "verifier",
      nodes: {
        verifier: {
          status: verdict,
          tone: verdict === "BREACHED" ? "bad" : verdict === "HEALTHY" ? "good" : "warn",
        },
      },
      facts: [
        { label: "Verdict", value: verdict },
        { label: "Reason", value: reasons },
      ],
    });
  }

  const attempt = events(s, "settle_attempt")[0];
  if (attempt) {
    steps.push({
      key: "settle_attempt",
      at: attempt.created_at,
      title: "Settlement authorised",
      detail: `BREACHED inside the decision window, so the verifier's preimage goes to the buyer node's scoped settlement adapter (attempt ${str(
        attempt.detail.attempt,
      )}).`,
      focus: "verifier",
      nodes: { verifier: { status: "Preimage released", tone: "active" } },
      connectors: { 1: "done", 2: "flow" },
    });
  }

  const paid = events(s, "settled_paid")[0];
  if (paid) {
    steps.push({
      key: "settled_paid",
      at: paid.created_at,
      title: `Receiver confirms Paid — ${amount} to the buyer`,
      detail: `The buyer's node settles the hold invoice and reads back Paid. The ${amount} moved inside the Fiber channel to ${c.buyer_id}.`,
      focus: "buyer",
      nodes: {
        hold: { status: "Paid", tone: "good" },
        buyer: { status: `Paid ${amount}`, tone: "good" },
      },
      connectors: { 2: "done" },
      token: { seg: 2, label: amount },
      facts: [{ label: "Payment hash", value: str(paid.detail.payment_hash), mono: true }],
    });
  }

  const cancelled = events(s, "cancelled")[0];
  if (cancelled) {
    const d = cancelled.detail;
    const cleared = Number(d.offered_cleared_shannons ?? 0);
    steps.push({
      key: "cancelled",
      at: cancelled.created_at,
      title: "Hold cancelled — no rebate owed",
      detail:
        cleared > 0
          ? `HEALTHY means no rebate is owed, so the hold invoice is cancelled and never paid. The vendor's offered TLC dropped by ${formatCkb(cleared)}.`
          : `HEALTHY means no rebate is owed, so the hold invoice is cancelled and never paid. The vendor readback shows offered TLC ${str(
              d.before_offered_tlc,
            )} before and ${str(d.after_offered_tlc)} after cancel, so this run does not itself show capacity being restored.`,
      focus: "hold",
      nodes: {
        vendor: { status: "Not charged", tone: "good" },
        hold: { status: "Cancelled", tone: "neutral" },
        buyer: { status: "No payout · service healthy", tone: "neutral" },
      },
      connectors: { 1: "stopped" },
      facts: [
        { label: "Offered TLC before → after", value: `${str(d.before_offered_tlc)} → ${str(d.after_offered_tlc)}`, mono: true },
        { label: "Local balance before → after", value: `${str(d.before_local)} → ${str(d.after_local)}`, mono: true },
        { label: "Pending TLCs after", value: str(d.pending_tlc_count_after) },
      ],
    });
  }

  const retry = events(s, "settle_already_paid")[0];
  if (retry) {
    steps.push({
      key: "settle_already_paid",
      at: retry.created_at,
      title: "Settlement retried — already Paid, nothing sent",
      detail: `A second settle request was made. ProofSLA read the original invoice back from Fiber (source: ${str(
        retry.detail.source,
      )}), found it already Paid and did not send another payment.`,
      focus: "hold",
      nodes: { verifier: { status: "Retry: already Paid", tone: "active" } },
    });
  }

  const reconciled = events(s, "reconciled")[0];
  if (reconciled) {
    const d = reconciled.detail as {
      second_payment_created?: boolean;
      invoice?: { status?: string };
      payment?: { status?: string };
    };
    steps.push({
      key: "reconciled",
      at: reconciled.created_at,
      title: `Reconciled — second_payment_created: ${String(d.second_payment_created)}`,
      detail: `Invoice ${str(d.invoice?.status)}, payment ${str(d.payment?.status)}, same payment hash. The buyer was paid exactly once.`,
      focus: "buyer",
      nodes: { buyer: { status: `Paid ${amount} · once`, tone: "good" }, verifier: { status: "Reconciled", tone: "good" } },
      facts: [{ label: "second_payment_created", value: String(d.second_payment_created), mono: true }],
    });
  }

  if (id === "C") {
    steps.push({
      key: "final_state",
      at: c.updated_at,
      title: "End of recording — nothing settled",
      detail: `UNKNOWN never authorises payment. Last recorded state: commercial ${c.commercial_status}, Fiber ${c.fiber_status}, evidence ${c.evidence_verdict}. The hold was still held — not paid, not cancelled.`,
      focus: "buyer",
      nodes: {
        hold: { status: `Still ${c.fiber_status} · not paid`, tone: "warn" },
        buyer: { status: "No payout", tone: "warn" },
      },
      connectors: { 1: "stopped" },
      facts: [
        { label: "Commercial", value: c.commercial_status },
        { label: "Fiber", value: c.fiber_status },
        { label: "Evidence", value: c.evidence_verdict },
      ],
    });
  }

  return steps;
}

export function buildOutcome(id: ScenarioId, s: CaptureScenario): ReplayOutcome {
  const c = s.commitment;
  const amount = formatCkb(c.rebate_amount_shannons);
  if (id === "A") {
    return {
      headline: `Breach verified — the buyer received the ${amount} rebate`,
      explanation: `Both demo probes signed HTTP 503 responses during the coverage window. availability-v1 returned BREACHED, the verifier released the preimage, and the buyer's node confirmed Paid.`,
      amount: `${amount} paid to ${c.buyer_id}`,
      outcomeLabel: `${c.commercial_status} · ${c.fiber_status} · ${c.evidence_verdict}`,
      tone: "good",
      receipt: true,
    };
  }
  if (id === "B") {
    return {
      headline: "Service healthy — hold cancelled, no rebate paid",
      explanation:
        "Both probes signed HTTP 200 responses, so the verdict was HEALTHY. The hold invoice was cancelled instead of settled; the buyer was never paid and the vendor was not charged.",
      amount: `${amount} not paid`,
      outcomeLabel: `${c.commercial_status} · ${c.fiber_status} · ${c.evidence_verdict}`,
      tone: "neutral",
      receipt: false,
    };
  }
  if (id === "C") {
    return {
      headline: "Evidence conflicted — no payout",
      explanation:
        "probe-a signed HTTP 503s while probe-b signed HTTP 200s. Conflicting evidence yields UNKNOWN, and UNKNOWN never settles. The funded hold stayed in place, unpaid, until the recording ended.",
      amount: `${amount} held, not paid`,
      outcomeLabel: `${c.commercial_status} · ${c.fiber_status} · ${c.evidence_verdict}`,
      tone: "warn",
      receipt: false,
    };
  }
  return {
    headline: "Retry was safe — still exactly one payment",
    explanation:
      "After the breach was paid, a second settle request reached ProofSLA. It reconciled against the original Fiber invoice and payment instead of paying again. The stored reconciliation records second_payment_created: false.",
    amount: `${amount} paid once to ${c.buyer_id}`,
    outcomeLabel: `${c.commercial_status} · ${c.fiber_status} · ${c.evidence_verdict}`,
    tone: "good",
    receipt: true,
  };
}

/** Fold steps 0..index into the visible node and connector state. */
export function stateAt(steps: ReplayStep[], index: number) {
  const nodes: Record<NodeKey, NodeState> = { ...INITIAL_NODES };
  const connectors: Record<0 | 1 | 2, ConnectorState> = { 0: "idle", 1: "idle", 2: "idle" };
  for (let i = 0; i <= index && i < steps.length; i++) {
    const step = steps[i];
    for (const [k, v] of Object.entries(step.nodes)) nodes[k as NodeKey] = v as NodeState;
    for (const [k, v] of Object.entries(step.connectors ?? {})) connectors[Number(k) as 0 | 1 | 2] = v as ConnectorState;
  }
  return { nodes, connectors };
}

export function stepDurationMs(stepCount: number): number {
  return Math.min(2100, Math.max(1300, Math.round(16000 / Math.max(stepCount, 1))));
}
