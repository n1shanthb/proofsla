import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Commitment } from "@/lib/types";
import { isFundedCoverage, isPaidRebate } from "@/lib/types";
import { formatCkb, formatTs, shortId } from "@/lib/utils";
import { Card, Eyebrow } from "@/components/ui/Card";
import {
  StatusBadge,
  commercialTone,
  evidenceTone,
  fiberTone,
} from "@/components/ui/StatusBadge";

export function CommitmentCard({ commitment }: { commitment: Commitment }) {
  const funded = isFundedCoverage(commitment);
  const paid = isPaidRebate(commitment);

  const hint = commitmentHint(commitment, funded, paid);

  return (
    <Card className="transition hover:border-primary/30 hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Eyebrow>{commitment.covered_service}</Eyebrow>
          <h3 className="mt-1 text-[17px] font-semibold text-ink">
            {formatCkb(commitment.rebate_amount_shannons)} rebate
          </h3>
          <p className="mt-1 text-sm text-muted">
            {shortId(commitment.id)} · updated {formatTs(commitment.updated_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone={commercialTone(commitment.commercial_status)}>
            {commitment.commercial_status}
          </StatusBadge>
          <StatusBadge tone={fiberTone(commitment.fiber_status)}>{commitment.fiber_status}</StatusBadge>
          <StatusBadge tone={evidenceTone(commitment.evidence_verdict)}>
            {commitment.evidence_verdict}
          </StatusBadge>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
        <span className="text-sm text-muted">{hint}</span>
        <Link
          href={`/app/commitments/${commitment.id}`}
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          View
          <ArrowRight size={16} />
        </Link>
      </div>
    </Card>
  );
}

export function commitmentHint(c: Commitment, funded: boolean, paid: boolean): string {
  if (paid) return "Rebate paid — view receipt";
  if (c.commercial_status === "CANCELLED" || c.fiber_status === "CANCELLED") return "Hold cancelled — no payout";
  if (c.fiber_status === "EXPIRED" || c.commercial_status === "EXPIRED") return "Hold expired — no payout";
  if (c.commercial_status === "UNRESOLVED") return "Unresolved — needs reconciliation";
  if (c.commercial_status === "SETTLED") return "Settled — confirm receiver Paid";
  if (funded && c.evidence_verdict === "UNKNOWN" && c.commercial_status === "ACTIVE") {
    return "Funded — evidence inconclusive, no payout";
  }
  if (funded) return "Funded coverage — manage lifecycle";
  if (c.fiber_status === "OPEN") return "Hold open — not funded until Received";
  return "Awaiting funding";
}