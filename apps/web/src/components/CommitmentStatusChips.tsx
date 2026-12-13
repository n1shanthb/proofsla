import type { Commitment } from "@/lib/types";
import {
  StatusBadge,
  commercialTone,
  evidenceTone,
  fiberTone,
} from "@/components/ui/StatusBadge";
import { isFundedCoverage, isPaidRebate } from "@/lib/types";

export function CommitmentStatusChips({ commitment }: { commitment: Commitment }) {
  return (
    <div className="flex flex-wrap gap-2">
      <StatusBadge tone={commercialTone(commitment.commercial_status)}>
        Commercial · {commitment.commercial_status}
      </StatusBadge>
      <StatusBadge tone={fiberTone(commitment.fiber_status)}>Fiber · {commitment.fiber_status}</StatusBadge>
      <StatusBadge tone={evidenceTone(commitment.evidence_verdict)}>
        Evidence · {commitment.evidence_verdict}
      </StatusBadge>
      {isFundedCoverage(commitment) ? <StatusBadge tone="good">Funded coverage</StatusBadge> : null}
      {isPaidRebate(commitment) ? <StatusBadge tone="good">Rebate paid</StatusBadge> : null}
    </div>
  );
}