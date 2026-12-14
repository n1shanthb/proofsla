"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Scale, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { isFundedCoverage, isPaidRebate } from "@/lib/types";
import {
  DEFAULT_RECORDED_RUN,
  SCENARIO_FINAL_FILES,
  SCENARIO_FOLDERS,
  fetchRecordedJson,
} from "@/lib/recorded";
import { isRecordedHostMode } from "@/lib/runtime";
import { Button } from "@/components/ui/Button";
import { Card, Eyebrow } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";

type DemoMode = "LIVE" | "RECORDED";
type Scenario = keyof typeof SCENARIO_FOLDERS;
type StepState = "pending" | "running" | "done" | "error";

const SCENARIOS: {
  id: Scenario;
  title: string;
  probeMode: "outage" | "healthy" | "conflict";
  outcome: string;
}[] = [
  { id: "A", title: "Qualifying breach", probeMode: "outage", outcome: "Fund → evaluate → receiver Paid" },
  { id: "B", title: "Healthy service", probeMode: "healthy", outcome: "Cancel hold → capacity restore readback" },
  { id: "C", title: "Conflicting evidence", probeMode: "conflict", outcome: "UNKNOWN → no payout" },
  { id: "D", title: "Replay & reconciliation", probeMode: "outage", outcome: "second_payment_created = false" },
];

const FLOW = [
  "Rebate committed",
  "Coverage established",
  "Evidence collected",
  "Policy evaluated",
  "Settled or cancelled",
  "Independent confirmation",
];

export default function JudgeDemoPage() {
  const hostedRecorded = isRecordedHostMode();
  const [mode, setMode] = useState<DemoMode>("RECORDED");
  const [scenario, setScenario] = useState<Scenario>("A");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<{ label: string; state: StepState; detail?: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [recordedSummary, setRecordedSummary] = useState<unknown>(null);
  const [commitmentId, setCommitmentId] = useState<string | null>(null);
  const [techOpen, setTechOpen] = useState(false);
  const [finalSnapshot, setFinalSnapshot] = useState<unknown>(null);

  const flowProgress = useMemo(() => {
    const done = steps.filter((s) => s.state === "done").length;
    const total = Math.max(steps.length, 1);
    return Math.min(FLOW.length, Math.round((done / total) * FLOW.length));
  }, [steps]);

  const resetSteps = (labels: string[]) => setSteps(labels.map((label) => ({ label, state: "pending" as StepState })));

  const runRecorded = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setRecordedSummary(null);
    setFinalSnapshot(null);
    const folder = SCENARIO_FOLDERS[scenario];
    const labels = ["Load SUMMARY", "Load scenario artifacts", "Display evidence"];
    resetSteps(labels);
    try {
      setSteps((s) => s.map((x, i) => (i === 0 ? { ...x, state: "running" } : x)));
      const summary = await fetchRecordedJson(DEFAULT_RECORDED_RUN, "SUMMARY.json");
      setRecordedSummary(summary);
      setSteps((s) => s.map((x, i) => (i === 0 ? { ...x, state: "done" } : i === 1 ? { ...x, state: "running" } : x)));
      const created = await fetchRecordedJson<{ id?: string }>(DEFAULT_RECORDED_RUN, `${folder}/01-created.json`);
      const final = await fetchRecordedJson(
        DEFAULT_RECORDED_RUN,
        `${folder}/${SCENARIO_FINAL_FILES[scenario]}`,
      );
      const id = created.id ?? null;
      setCommitmentId(id);
      setFinalSnapshot(final);
      setSteps((s) =>
        s.map((x, i) =>
          i === 1
            ? { ...x, state: "done", detail: `Recorded id ${id ?? "—"}` }
            : i === 2
              ? { ...x, state: "done", detail: "Sanitized artifact loaded (not a new payment)" }
              : x,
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
    if (hostedRecorded || isRecordedHostMode()) {
      setError("Live Fiber operations are disabled on the public recorded host. Switch is locked to RECORDED EVIDENCE.");
      return;
    }
    setBusy(true);
    setError(null);
    setRecordedSummary(null);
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
        const cancel = await api.cancel(c.id);
        advance("done", cancel.capacity_restored ? "capacity_restored" : "cancel returned");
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
  }, [busy, scenario, hostedRecorded]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interactive judge demo"
        description="Vendor funds → evidence verifier → buyer confirmation. Animations never imply payment before backend confirmation."
      />
      {hostedRecorded ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-ink">
          Public recorded host — sanitized historical testnet evidence only. Live fund/settle/cancel APIs are disabled in
          this deployment. For live Fiber operations, use the controlled local demo environment.
        </p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-3">
        <ActorCard icon={Building2} title="Vendor" text="Funds capped rebate as Fiber hold" active={flowProgress >= 1} />
        <ActorCard icon={ShieldCheck} title="Evidence verifier" text="Signed probes + availability-v1" active={flowProgress >= 3} />
        <ActorCard icon={Scale} title="Buyer" text="Confirms Received / Paid readbacks" active={flowProgress >= 6 || (!!finalSnapshot && mode === "RECORDED")} />
      </div>

      <Card className="overflow-hidden !p-0">
        <div className="grid md:grid-cols-2">
          <button
            type="button"
            disabled={busy || hostedRecorded}
            onClick={() => {
              if (!hostedRecorded) setMode("LIVE");
            }}
            className={cn(
              "border-b border-border p-5 text-left transition md:border-b-0 md:border-r",
              mode === "LIVE" ? "bg-gradient-to-br from-[#9638e9]/15 to-[#6028e8]/10" : "bg-white hover:bg-primary-soft/20",
              hostedRecorded && "cursor-not-allowed opacity-60",
            )}
          >
            <StatusBadge tone={mode === "LIVE" ? "good" : "neutral"}>LIVE TESTNET</StatusBadge>
            <h2 className="mt-2 text-lg font-semibold text-ink">Real Fiber operations</h2>
            <p className="mt-1 text-sm text-muted">
              {hostedRecorded
                ? "Disabled on public host — local controlled environment only."
                : "Creates holds, probes, settle/cancel against running nodes."}
            </p>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setMode("RECORDED")}
            className={cn(
              "p-5 text-left transition",
              mode === "RECORDED" ? "bg-gradient-to-br from-[#9638e9]/15 to-[#6028e8]/10" : "bg-white hover:bg-primary-soft/20",
            )}
          >
            <StatusBadge tone={mode === "RECORDED" ? "good" : "neutral"}>RECORDED EVIDENCE</StatusBadge>
            <h2 className="mt-2 text-lg font-semibold text-ink">Sanitized prior testnet run</h2>
            <p className="mt-1 text-sm text-muted">Read-only. Never silently substituted for live payments.</p>
          </button>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card>
          <Eyebrow>Scenario</Eyebrow>
          <div className="mt-3 space-y-2">
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={busy}
                onClick={() => setScenario(s.id)}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition",
                  scenario === s.id ? "border-primary bg-primary-soft/50" : "border-border hover:border-primary/30",
                )}
              >
                <div>
                  <p className="font-semibold text-ink">
                    {s.id} · {s.title}
                  </p>
                  <p className="text-sm text-muted">{s.outcome}</p>
                </div>
                {scenario === s.id ? <StatusBadge tone="soft">Selected</StatusBadge> : null}
              </button>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button disabled={busy} onClick={mode === "LIVE" ? runLive : runRecorded}>
              {busy ? "Running…" : mode === "LIVE" ? "Start live scenario" : "Load recorded scenario"}
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setSteps([]);
                setError(null);
                setFinalSnapshot(null);
                setRecordedSummary(null);
              }}
            >
              Reset UI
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
        </Card>

        <Card>
          <Eyebrow>Lifecycle flow</Eyebrow>
          <ul className="mt-4">
            {FLOW.map((label, i) => {
              const done = i < flowProgress;
              const active = i === flowProgress && busy;
              return (
                <li key={label} className="relative border-l-2 border-[#ddd6fe] pb-4 pl-[18px] last:border-transparent last:pb-0">
                  <span
                    className={cn(
                      "absolute -left-[9px] top-1 h-3 w-3 rounded-full border-[3px] border-white",
                      done ? "bg-success" : active ? "bg-primary animate-pulse" : "bg-[#a78bfa]",
                    )}
                  />
                  <p className={cn("text-sm font-semibold", done || active ? "text-ink" : "text-muted")}>{label}</p>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 h-px bg-border" />
          <div className="mt-4">
            <Eyebrow>Execution steps</Eyebrow>
          </div>
          <ul className="mt-3 space-y-2">
            {steps.length === 0 ? <li className="text-sm text-muted">Awaiting start</li> : null}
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
        </Card>
      </div>

      <Card>
        <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setTechOpen(!techOpen)}>
          <Eyebrow>Technical evidence panel</Eyebrow>
          <span className="text-sm font-semibold text-primary">{techOpen ? "Hide" : "Expand"}</span>
        </button>
        {techOpen ? (
          <pre className="mt-3 max-h-96 overflow-auto rounded-lg bg-[#f4f2fc] p-3 text-xs">
            {JSON.stringify({ mode, scenario, commitmentId, recordedSummary, finalSnapshot, steps }, null, 2)}
          </pre>
        ) : (
          <p className="mt-2 text-sm text-muted">Raw step outputs and artifacts for technical judges.</p>
        )}
      </Card>
    </div>
  );
}

function ActorCard({
  icon: Icon,
  title,
  text,
  active,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  text: string;
  active: boolean;
}) {
  return (
    <Card className={cn(active && "border-[#a78bfa] bg-primary-soft/30")}>
      <Icon size={20} className="text-primary" />
      <p className="mt-2 font-semibold text-ink">{title}</p>
      <p className="text-sm text-muted">{text}</p>
    </Card>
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
