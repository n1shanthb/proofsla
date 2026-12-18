"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { isPaidRebate, isFundedCoverage, type Commitment } from "@/lib/types";
import { isRecordedHostMode } from "@/lib/runtime";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";

type Scenario = "A" | "B" | "C" | "D";
type StepState = "pending" | "running" | "done" | "error";

const SCENARIOS: { id: Scenario; title: string; probeMode: "outage" | "healthy" | "conflict" }[] = [
  { id: "A", title: "Qualifying breach", probeMode: "outage" },
  { id: "B", title: "Healthy service", probeMode: "healthy" },
  { id: "C", title: "Conflicting evidence", probeMode: "conflict" },
  { id: "D", title: "Replay & reconciliation", probeMode: "outage" },
];

/**
 * Live public-testnet run against the operator's local API and Fiber nodes.
 * Rendered only in the controlled local environment; never on the recorded host.
 */
export function LiveScenarioRunner() {
  const [scenario, setScenario] = useState<Scenario>("A");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<{ label: string; state: StepState; detail?: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [commitmentId, setCommitmentId] = useState<string | null>(null);
  const [finalSnapshot, setFinalSnapshot] = useState<Commitment | null>(null);
  const [techOpen, setTechOpen] = useState(false);

  const reset = () => {
    setSteps([]);
    setError(null);
    setCommitmentId(null);
    setFinalSnapshot(null);
  };

  const runLive = useCallback(async () => {
    if (busy || isRecordedHostMode()) return;
    setBusy(true);
    setError(null);
    setCommitmentId(null);
    setFinalSnapshot(null);
    const cfg = SCENARIOS.find((s) => s.id === scenario)!;
    const labels = [
      "Create commitment",
      "Fund hold",
      "Activate",
      "Run demo probes",
      "Evaluate",
      scenario === "B" ? "Cancel" : scenario === "C" ? "Settle (expect reject)" : "Settle",
      ...(scenario === "D" ? ["Replay settle", "Reconcile"] : []),
      "Final readback",
    ];
    setSteps(labels.map((label) => ({ label, state: "pending" as StepState })));
    let idx = 0;
    const start = () => setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
    const advance = (state: StepState, detail?: string) => {
      setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state, detail } : s)));
      if (state === "done" || state === "error") idx += 1;
    };

    try {
      start();
      const now = new Date();
      const demoHealth = `${process.env.NEXT_PUBLIC_DEMO_URL?.replace(/\/$/, "") || "http://127.0.0.1:8100"}/health`;
      let c = await api.createCommitment({
        vendor_id: "vendor-demo",
        buyer_id: "buyer-demo",
        covered_endpoint: demoHealth,
        covered_service: `judge-demo-${scenario}`,
        coverage_start: new Date(now.getTime() - 5 * 60 * 1000).toISOString(),
        coverage_end: new Date(now.getTime() + 2 * 3600 * 1000).toISOString(),
        decision_deadline: new Date(now.getTime() + 3 * 3600 * 1000).toISOString(),
        rebate_amount_shannons: 100_000_000,
        expected_probe_ids: ["probe-a", "probe-b"],
        expected_probe_pubkeys: {},
      });
      setCommitmentId(c.id);
      advance("done", c.id);

      start();
      c = await api.fund(c.id);
      if (!isFundedCoverage(c)) c = await api.refresh(c.id);
      advance("done", c.fiber_status);

      start();
      c = await api.activate(c.id);
      advance("done");

      start();
      await api.runProbes(c.id, cfg.probeMode);
      advance("done");

      start();
      await api.evaluate(c.id);
      advance("done");

      if (scenario === "B") {
        start();
        const cancel = await api.cancel(c.id);
        advance("done", cancel.capacity_restored ? "capacity_restored" : "cancel returned");
      } else if (scenario === "C") {
        start();
        try {
          await api.settle(c.id);
          advance("error", "Expected HTTP error");
        } catch (e) {
          advance("done", e instanceof ApiError ? e.body.slice(0, 80) : "rejected");
        }
      } else {
        start();
        await api.settle(c.id);
        advance("done");
        if (scenario === "D") {
          start();
          const replay = await api.settle(c.id);
          advance("done", replay.second_payment_created === false ? "no second payment" : "check detail");
          start();
          await api.reconcile(c.id);
          advance("done");
        }
      }

      start();
      const final = await api.getCommitment(c.id);
      setFinalSnapshot(final);
      const pass =
        scenario === "A" || scenario === "D"
          ? isPaidRebate(final)
          : scenario === "B"
            ? final.fiber_status === "CANCELLED"
            : final.evidence_verdict === "UNKNOWN";
      advance(pass ? "done" : "error", `${final.commercial_status} / ${final.fiber_status}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.body : e instanceof Error ? e.message : "Live demo failed");
      setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "error" } : s)));
    } finally {
      setBusy(false);
    }
  }, [busy, scenario]);

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <StatusBadge tone="good">LIVE TESTNET · local controlled environment</StatusBadge>
          <h2 className="mt-2 text-lg font-semibold text-ink">Run a new scenario on public CKB testnet</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Creates a real hold, probes, and settles or cancels against the operator&apos;s running Fiber nodes. Separate
            from the recorded replay above.
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            disabled={busy}
            onClick={() => {
              setScenario(s.id);
              reset();
            }}
            className={cn(
              "rounded-control border px-3 py-2 text-sm font-semibold transition",
              scenario === s.id ? "border-primary bg-primary-soft/60 text-primary" : "border-border text-ink hover:border-primary/30",
            )}
          >
            {s.id} · {s.title}
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={runLive}>
          {busy ? "Running…" : "Start live scenario"}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={reset}>
          Reset
        </Button>
      </div>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {commitmentId ? (
        <p className="mt-3 text-sm">
          Commitment:{" "}
          <Link href={`/app/commitments/${commitmentId}`} className="font-semibold text-primary hover:underline">
            {commitmentId}
          </Link>
        </p>
      ) : null}
      <ul className="mt-4 space-y-2">
        {steps.map((step) => (
          <li key={step.label} className="flex items-start gap-2 text-sm">
            <span
              className={cn(
                "mt-1 h-2.5 w-2.5 shrink-0 rounded-full",
                step.state === "done"
                  ? "bg-success"
                  : step.state === "running"
                    ? "bg-primary animate-pulse"
                    : step.state === "error"
                      ? "bg-danger"
                      : "bg-border",
              )}
            />
            <span>
              <strong className="text-ink">{step.label}</strong>
              {step.detail ? <span className="text-muted"> — {step.detail}</span> : null}
            </span>
          </li>
        ))}
      </ul>
      {finalSnapshot ? (
        <div className="mt-4">
          <button type="button" className="text-sm font-semibold text-primary" onClick={() => setTechOpen(!techOpen)}>
            {techOpen ? "Hide final readback" : "Show final readback"}
          </button>
          {techOpen ? (
            <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-[#f4f2fc] p-3 text-xs">
              {JSON.stringify(finalSnapshot, null, 2)}
            </pre>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
