export type CommercialStatus =
  | "DRAFT"
  | "FUNDED"
  | "ACTIVE"
  | "SETTLED"
  | "CANCELLED"
  | "EXPIRED"
  | "UNRESOLVED";

export type EvidenceVerdict = "HEALTHY" | "BREACHED" | "UNKNOWN";

export type FiberPaymentStatus =
  | "NONE"
  | "OPEN"
  | "RECEIVED"
  | "PAID"
  | "CANCELLED"
  | "EXPIRED";

export interface Commitment {
  id: string;
  vendor_id: string;
  buyer_id: string;
  covered_endpoint: string;
  covered_service: string;
  coverage_start: string;
  coverage_end: string;
  decision_deadline: string;
  rebate_amount_shannons: number;
  asset: string;
  network: string;
  policy_version: string;
  expected_probe_ids: string[];
  expected_probe_pubkeys: Record<string, string>;
  invoice_hash: string | null;
  invoice_address: string | null;
  commercial_status: CommercialStatus;
  evidence_verdict: EvidenceVerdict;
  fiber_status: FiberPaymentStatus;
  funding_tx_ref: string | null;
  channel_id: string | null;
  settlement_attempted: number;
  created_at: string;
  updated_at: string;
}

export interface CommitmentCreate {
  vendor_id: string;
  buyer_id: string;
  covered_endpoint: string;
  covered_service: string;
  coverage_start: string;
  coverage_end: string;
  decision_deadline: string;
  rebate_amount_shannons: number;
  asset?: string;
  network?: string;
  policy_version?: string;
  expected_probe_ids: string[];
  expected_probe_pubkeys?: Record<string, string>;
}

export interface Verdict {
  commitment_id: string;
  verdict: EvidenceVerdict;
  reasons: string[];
  observation_ids: string[];
}

export interface Observation {
  probe_id: string;
  commitment_id: string;
  endpoint_id: string;
  observed_at: string;
  observed_at_raw?: string | null;
  response_status: number;
  latency_ms: number;
  observation_id: string;
  signature_hex: string;
  public_key_hex: string;
}

export interface ReconcileResult {
  commitment_id: string;
  commercial_status: CommercialStatus;
  evidence_verdict: EvidenceVerdict;
  fiber_status: FiberPaymentStatus;
  invoice_status: string | null;
  payment_status: string | null;
  second_payment_created: boolean;
  detail: Record<string, unknown>;
}

export interface FiberStatus {
  vendor: {
    version?: string;
    pubkey?: string;
    channels?: string | number;
    local_balances?: Array<{
      channel_id?: string;
      local_balance?: string;
      offered_tlc_balance?: string;
      state?: { state_name?: string };
    }>;
  };
  buyer: {
    version?: string;
    pubkey?: string;
    channels?: string | number;
  };
}

export interface SettleResult {
  status: string;
  fiber_status?: string;
  idempotency?: string;
  second_payment_created?: boolean;
  payment_hash?: string;
  detail?: string;
  invoice_status?: string;
}

export interface CancelResult {
  status: string;
  before_offered_tlc?: string;
  after_offered_tlc?: string;
  before_local?: string;
  after_local?: string;
  capacity_restored?: boolean;
  offered_cleared_shannons?: number;
}

export function isFundedCoverage(c: Commitment): boolean {
  return (
    c.fiber_status === "RECEIVED" &&
    (c.commercial_status === "FUNDED" || c.commercial_status === "ACTIVE")
  );
}

export function isPaidRebate(c: Commitment): boolean {
  return c.fiber_status === "PAID" && c.commercial_status === "SETTLED";
}
