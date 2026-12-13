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

  let hint = "Awaiting funding";
  if (paid) hint = "Rebate paid — view receipt";
  else if (funded) hint = "Funded coverage — manage lifecycle";
  else if (commitment.fiber_status === "OPEN") hint = "Hold open — confirm Received to fund";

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