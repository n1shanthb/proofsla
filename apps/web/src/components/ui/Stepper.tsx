import { cn } from "@/lib/utils";

export function Stepper({
  steps,
  current,
}: {
  steps: { id: string; label: string }[];
  current: number;
}) {
  return (
    <ol className="flex flex-col gap-0">
      {steps.map((step, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={step.id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < steps.length - 1 ? (
              <span
                className={cn(
                  "absolute left-[11px] top-6 h-[calc(100%-12px)] w-0.5",
                  done ? "bg-success" : "bg-[#ddd6fe]",
                )}
              />
            ) : null}
            <span
              className={cn(
                "relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                done && "bg-success text-white",
                active && "bg-gradient-to-br from-[#9638e9] to-[#6028e8] text-white",
                !done && !active && "border-2 border-[#ddd6fe] bg-white text-muted",
              )}
            >
              {done ? "✓" : i + 1}
            </span>
            <div className="pt-0.5">
              <p className={cn("text-sm font-semibold", active ? "text-ink" : "text-muted")}>{step.label}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
