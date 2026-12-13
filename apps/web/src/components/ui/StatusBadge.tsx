import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  good: "bg-[var(--success-bg)] text-[var(--success)]",
  warn: "bg-[var(--warning-bg)] text-[var(--warning)]",
  bad: "bg-[var(--danger-bg)] text-[var(--danger)]",
  soft: "bg-[var(--primary-soft)] text-[var(--primary)]",
  neutral: "bg-[#eceaf7] text-[var(--muted)]",
};

export function StatusBadge({
  children,
  tone = "soft",
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof styles;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold",
        styles[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function commercialTone(status: string) {
  if (status === "SETTLED" || status === "FUNDED" || status === "ACTIVE") return "good" as const;
  if (status === "UNRESOLVED" || status === "EXPIRED") return "warn" as const;
  if (status === "CANCELLED") return "neutral" as const;
  return "soft" as const;
}

export function fiberTone(status: string) {
  if (status === "RECEIVED" || status === "PAID") return "good" as const;
  if (status === "OPEN" || status === "EXPIRED") return "warn" as const;
  if (status === "CANCELLED") return "neutral" as const;
  return "soft" as const;
}

export function evidenceTone(verdict: string) {
  if (verdict === "HEALTHY") return "good" as const;
  if (verdict === "BREACHED") return "bad" as const;
  return "warn" as const;
}
