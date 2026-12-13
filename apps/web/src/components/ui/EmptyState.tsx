import { Card } from "./Card";
import { Button } from "./Button";

export function EmptyState({
  title,
  description,
  actionHref,
  actionLabel,
}: {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <Card className="text-center">
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-muted">{description}</p>
      {actionHref && actionLabel ? (
        <div className="mt-4 flex justify-center">
          <Button href={actionHref}>{actionLabel}</Button>
        </div>
      ) : null}
    </Card>
  );
}

export function ErrorState({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return (
    <Card className="border-danger/20 bg-danger-bg/40">
      <h3 className="text-[15px] font-semibold text-danger">{title}</h3>
      <p className="mt-2 text-sm text-ink/80">{message}</p>
      {onRetry ? (
        <div className="mt-4">
          <Button variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

export function LoadingSkeleton({ label = "Loading…" }: { label?: string }) {
  return (
    <Card>
      <div className="animate-pulse space-y-3" aria-busy="true" aria-live="polite">
        <div className="h-4 w-32 rounded bg-primary-soft" />
        <div className="h-8 w-48 rounded bg-border" />
        <div className="h-4 w-full rounded bg-border/70" />
        <p className="text-sm text-muted">{label}</p>
      </div>
    </Card>
  );
}
