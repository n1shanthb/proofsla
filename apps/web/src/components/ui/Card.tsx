import { cn } from "@/lib/utils";

export function Card({
  children,
  className,
  focus,
}: {
  children: React.ReactNode;
  className?: string;
  focus?: boolean;
}) {
  return (
    <section
      className={cn(
        "rounded-card border border-border bg-white/95 p-[22px] shadow-card",
        focus && "border-[1.5px] border-[#a78bfa]",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function Metric({ children }: { children: React.ReactNode }) {
  return <div className="tabular text-[30px] font-bold tracking-[-1px] text-ink">{children}</div>;
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-bold uppercase tracking-[1.4px] text-primary">{children}</div>
  );
}
