"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { isFundedCoverage, isPaidRebate } from "@/lib/types";
import { DEFAULT_RECORDED_RUN, SCENARIO_FOLDERS, fetchRecordedJson } from "@/lib/recorded";
import { Button } from "@/components/ui/Button";
import { Card, Eyebrow } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";

type DemoMode = "LIVE" | "RECORDED";
type Scenario = keyof typeof SCENARIO_FOLDERS;
type StepState = "pending" | "running" | "done" | "error";

const SCENARIOS: { id: Scenario; title: string; probeMode: "outage" | "healthy" | "conflict"; outcome: string }[] = [
  { id: "A", title: "Breach → settle → Paid", probeMode: "outage", outcome: "BREACHED then Fiber PAID + SETTLED" },
  { id: "B", title: "Healthy → cancel", probeMode: "healthy", outcome: "HEALTHY then cancel hold + capacity restored" },
  { id: "C", title: "Conflicting probes", probeMode: "conflict", outcome: "UNKNOWN — settlement rejected" },
  { id: "D", title: "Replay settle / reconcile", probeMode: "outage", outcome: "Second settle must not create payment" },
];

export default function JudgeDemoPage() {
  const [mode, setMode] = useState<DemoMode>("RECORDED");
  const [scenario, setScenario] = useState<Scenario>("A");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<{ label: string; state: StepState; detail?: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [recordedSummary, setRecordedSummary] = useState<unknown>(null);
  const [commitmentId, setCommitmentId] = useState<string | null>(null);

  const resetSteps = (labels: string[]) => setSteps(labels.map((label) => ({ label, state: "pending" as StepState })));

  const runRecorded = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setRecordedSummary(null);
    const folder = SCENARIO_FOLDERS[scenario];
    const labels = ["Load SUMMARY", "Load scenario artifacts", "Display evidence"];
    resetSteps(labels);
    try {
      setSteps((s) => s.map((x, i) => (i === 0 ? { ...x, state: "running" } : x)));
      const summary = await fetchRecordedJson(DEFAULT_RECORDED_RUN, "SUMMARY.json");
      setRecordedSummary(summary);
      setSteps((s) => s.map((x, i) => (i === 0 ? { ...x, state: "done" } : i === 1 ? { ...x, state: "running" } : x)));
      const created = await fetchRecordedJson<{ id?: string }>(DEFAULT_RECORDED_RUN, `${folder}/01-created.json`);
      const final = await fetchRecordedJson(DEFAULT_RECORDED_RUN, `${folder}/07-final.json`).catch(() =>
        fetchRecordedJson(DEFAULT_RECORDED_RUN, `${folder}/09-final.json`),
      );
      const id = created.id ?? null;
      setCommitmentId(id);
      setSteps((s) =>
        s.map((x, i) =>
          i === 1 ? { ...x, state: "done", detail: `Recorded id ${id ?? "—"}` } : i === 2 ? { ...x, state: "done", detail: JSON.stringify(final).slice(0, 100) + "…" } : x,
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Recorded load failed");
      setSteps((s) => s.map((x) => (x.state === "running" ? { ...x, state: "error" } : x)));
    } finally {
      setBusy(false);
    }
  }, [busy, scenario]);

  const runLive = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setRecordedSummary(null);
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
    resetSteps(labels);
    let idx = 0;
    const advance = (state: StepState, detail?: string) => {
      setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state, detail } : s)));
      if (state === "done" || state === "error") idx += 1;
    };

    try {
      setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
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

      setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
      c = await api.fund(c.id);
      if (!isFundedCoverage(c)) c = await api.refresh(c.id);
      advance("done", c.fiber_status);

      setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
      c = await api.activate(c.id);
      advance("done");

      setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
      await api.runProbes(c.id, cfg.probeMode);
      advance("done");

      setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
      await api.evaluate(c.id);
      advance("done");

      if (scenario === "B") {
        setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
        await api.cancel(c.id);
        advance("done");
      } else if (scenario === "C") {
        setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
        try {
          await api.settle(c.id);
          advance("error", "Expected HTTP error");
        } catch (e) {
          advance("done", e instanceof ApiError ? e.body.slice(0, 80) : "rejected");
        }
      } else {
        setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
        await api.settle(c.id);
        advance("done");
        if (scenario === "D") {
          setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
          const replay = await api.settle(c.id);
          advance("done", replay.second_payment_created === false ? "no second payment" : "check detail");
          setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
          await api.reconcile(c.id);
          advance("done");
        }
      }

      setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, state: "running" } : s)));
      const final = await api.getCommitment(c.id);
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
    <div className="space-y-6">
      <DemoHeader mode={mode} />

      <Card>
        <Eyebrow>Mode</Eyebrow>
        <div className="mt-3 flex flex-wrap gap-2">
          <ModeButton active={mode === "LIVE"} onClick={() => setMode("LIVE")} label="LIVE" hint="Real testnet API + server-signed probes" />
          <ModeButton active={mode === "RECORDED"} onClick={() => setMode("RECORDED")} label="RECORDED" hint="Sanitized JSON from evidence/testnet — not live" />
        </div>
        {mode === "RECORDED" ? (
          <p className="mt-3 text-sm text-warning">
            Recorded replay — sanitized artifacts only. Never presented as live Fiber settlement.
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted">Live mode uses your local FastAPI + Fiber testnet. Requires funded channel capacity.</p>
        )}
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            disabled={busy}
            onClick={() => setScenario(s.id)}
            className={cn(
              "rounded-card border p-4 text-left transition",
              scenario === s.id ? "border-primary bg-primary-soft/40" : "border-border bg-white hover:border-primary/30",
            )}
          >
            <p className="font-semibold text-ink">
              {s.id}. {s.title}
            </p>
            <p className="mt-1 text-sm text-muted">{s.outcome}</p>
          </button>
        ))}
      </div>

      <Card>
        <Button disabled={busy} onClick={mode === "LIVE" ? runLive : runRecorded}>
          {busy ? "Running…" : mode === "LIVE" ? "Run live scenario" : "Load recorded scenario"}
        </Button>
        {commitmentId ? (
          <p className="mt-3 text-sm">
            Commitment:{" "}
            <Link href={`/app/commitments/${commitmentId}`} className="font-semibold text-primary hover:underline">
              {commitmentId}
            </Link>
          </p>
        ) : null}
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        <ul className="mt-4 space-y-2">
          {steps.map((step) => (
            <li key={step.label} className="flex items-start gap-2 text-sm">
              <StepDot state={step.state} />
              <span>
                <strong className="text-ink">{step.label}</strong>
                {step.detail ? <span className="text-muted"> — {step.detail}</span> : null}
              </span>
            </li>
          ))}
        </ul>
        {recordedSummary ? (
          <pre className="mt-4 max-h-48 overflow-auto rounded-lg bg-[#f4f2fc] p-3 text-xs">{JSON.stringify(recordedSummary, null, 2)}</pre>
        ) : null}
      </Card>
    </div>
  );
}

function DemoHeader({ mode }: { mode: DemoMode }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Judge</p>
      <h1 className="text-3xl font-bold text-ink">Demo scenarios A–D</h1>
      <p className="mt-1 text-muted">
        {mode === "LIVE" ? "Live Fiber testnet" : "Recorded evidence"} · dual demo probes (not commercial monitors)
      </p>
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  label,
  hint,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-control border px-4 py-2 text-left",
        active ? "border-primary bg-primary-soft" : "border-border bg-white",
      )}
    >
      <StatusBadge tone={active ? "good" : "neutral"}>{label}</StatusBadge>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </button>
  );
}

function StepDot({ state }: { state: StepState }) {
  const color =
    state === "done"
      ? "bg-success"
      : state === "running"
        ? "bg-primary animate-pulse"
        : state === "error"
          ? "bg-danger"
          : "bg-border";
  return <span className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", color)} />;
}