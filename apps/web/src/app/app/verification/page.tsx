"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment } from "@/lib/types";
import { CommitmentCard } from "@/components/CommitmentCard";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingSkeleton, EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
function VerificationIndexInner() {
  const router = useRouter();
  const search = useSearchParams();
  const redirectId = search.get("id");
  const [list, setList] = useState<Commitment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quickId, setQuickId] = useState("");

  const load = useCallback(async () => {
    try {
      setList(await api.listCommitments());
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Failed to load");
    }
  }, []);

  useEffect(() => {
    if (redirectId) {
      router.replace(`/app/verification/${redirectId}`);
      return;
    }
    void load();
  }, [load, redirectId, router]);

  if (redirectId) return <LoadingSkeleton label="Opening verification…" />;
  if (list === null && !error) return <LoadingSkeleton label="Loading commitments…" />;
  if (error && list === null) return <ErrorState title="Unavailable" message={error} onRetry={load} />;

  const sorted = [...(list ?? [])].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));

  return (
    <div className="space-y-6">
      <VerificationHeader />

      <Card>
        <p className="text-sm text-muted">Quick open by id</p>
        <QuickOpenForm
          quickId={quickId}
          setQuickId={setQuickId}
          onOpen={() => quickId.trim() && router.push(`/app/verification/${quickId.trim()}`)}
        />
      </Card>

      {sorted.length === 0 ? (
        <EmptyState
          title="No commitments"
          description="Create a commitment to verify evidence."
          actionHref="/app/commitments/new"
          actionLabel="Create"
        />
      ) : (
        <VerificationGrid sorted={sorted} />
      )}
    </div>
  );
}

function VerificationHeader() {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Evidence</p>
      <h1 className="text-3xl font-bold text-ink">Verification</h1>
      <p className="mt-1 max-w-2xl text-muted">
        Pick a commitment to inspect probe evidence, verdict reasons, and Fiber funding references. Demo probes are
        separate demonstration processes — not independent commercial monitors.
      </p>
    </div>
  );
}

function QuickOpenForm({
  quickId,
  setQuickId,
  onOpen,
}: {
  quickId: string;
  setQuickId: (v: string) => void;
  onOpen: () => void;
}) {
  return (
    <div className="mt-2 flex gap-2">
      <input
        className="flex-1 rounded-control border border-border px-3 py-2 text-sm"
        placeholder="Commitment uuid"
        value={quickId}
        onChange={(e) => setQuickId(e.target.value)}
      />
      <Button variant="secondary" onClick={onOpen}>
        Open
      </Button>
    </div>
  );
}

function VerificationGrid({ sorted }: { sorted: Commitment[] }) {
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {sorted.map((c) => (
        <li key={c.id}>
          <CommitmentCard commitment={c} />
          <Link href={`/app/verification/${c.id}`} className="mt-1 inline-block text-xs font-bold text-primary">
            Open evidence →
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function VerificationIndexPage() {
  return (
    <Suspense fallback={<LoadingSkeleton label="Loading…" />}>
      <VerificationIndexInner />
    </Suspense>
  );
}