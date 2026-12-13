import { cn } from "@/lib/utils";
import type { Commitment } from "@/lib/types";
import { isFundedCoverage, isPaidRebate } from "@/lib/types";

export function StateTimeline({ commitment }: { commitment: Commitment }) {
  const steps = [
    { key: "created", label: "Created", detail: "Agreement recorded", done: true },
    {
      key: "funded",
      label: "Funded",
      detail: "Receiver reports Received",
      done: isFundedCoverage(commitment) || isPaidRebate(commitment) || commitment.fiber_status === "CANCELLED",
    },
    {
      key: "active",
      label: "Coverage active",
      detail: "Service window open",
      done: commitment.commercial_status === "ACTIVE" || isPaidRebate(commitment) || commitment.commercial_status === "CANCELLED",
    },
    {
      key: "evaluated",
      label: "Evidence evaluated",
      detail: commitment.evidence_verdict,
      done: commitment.evidence_verdict !== "UNKNOWN" || isPaidRebate(commitment) || commitment.commercial_status === "CANCELLED",
    },
    {
      key: "outcome",
      label: isPaidRebate(commitment)
        ? "Settlement confirmed"
        : commitment.fiber_status === "CANCELLED"
          ? "Cancelled"
          : commitment.commercial_status === "UNRESOLVED"
            ? "Unresolved"
            : "Settlement or cancellation",
      detail: `${commitment.commercial_status} · ${commitment.fiber_status}`,
      done: isPaidRebate(commitment) || commitment.fiber_status === "CANCELLED",
    },
  ];

  return (
    <ul className="mt-4 list-none space-y-0 border-l-2 border-[#ddd6fe] pl-[18px]">
      {steps.map((step, i) => (
        <li key={step.key} className={cn("relative pb-5 last:pb-0", i === steps.length - 1 && "border-transparent")}>
          <span
            className={cn(
              "absolute -left-[27px] top-1 h-3 w-3 rounded-full border-[3px] border-white",
              step.done ? "bg-[#16a34a]" : "bg-[#a78bfa]",
            )}
          />
          <strong className="block text-sm text-ink">{step.label}</strong>
          <small className="text-muted">{step.detail}</small>
        </li>
      ))}
    </ul>
  );
}
