"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Building2,
  FileJson,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ScanSearch,
  SkipForward,
  StepForward,
  UserRound,
  X,
} from "lucide-react";
import { CAPTURE_RUN, SCRIPTED_RUN, loadCapture, type CaptureFile } from "@/lib/recorded-api";
import {
  SCENARIO_CARDS,
  buildOutcome,
  buildSteps,
  stateAt,
  stepDurationMs,
  type ConnectorState,
  type NodeKey,
  type NodeState,
  type ReplayStep,
  type ScenarioId,
} from "@/lib/replay";
import type { CancelResult } from "@/lib/types";
import { cn, formatCkb, formatClock, formatDay, shortId } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, Eyebrow } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";

const IDS: ScenarioId[] = ["A", "B", "C", "D"];

function parseScenario(v: string | null): ScenarioId | null {
  const up = (v ?? "").toUpperCase();
  return (IDS as string[]).includes(up) ? (up as ScenarioId) : null;
}

export function GuidedReplay() {
  const router = useRouter();
  const search = useSearchParams();
  const urlScenario = parseScenario(search.get("scenario"));
  const wantResult = search.get("view") === "result";

  const [capture, setCapture] = useState<CaptureFile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scenario, setScenario] = useState<ScenarioId>(urlScenario ?? "A");
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [rawOpen, setRawOpen] = useState(false);
  const [priorCancel, setPriorCancel] = useState<CancelResult | null>(null);
  const appliedResultLink = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const rawRef = useRef<HTMLDivElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);
  const revealOutcome = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadCapture()
      .then((data) => {
        if (!cancelled) setCapture(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : "Recorded capture unavailable");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const data = capture?.scenarios[scenario] ?? null;
  const steps = useMemo(() => (data ? buildSteps(scenario, data) : []), [scenario, data]);
  const outcome = useMemo(() => (data ? buildOutcome(scenario, data) : null), [scenario, data]);
  const last = steps.length - 1;
  const duration = stepDurationMs(steps.length);
  const finished = steps.length > 0 && index >= last;
  const current: ReplayStep | null = index >= 0 ? steps[Math.min(index, last)] ?? null : null;
  const view = useMemo(() => stateAt(steps, index), [steps, index]);

  // Back/forward navigation changes the URL scenario; follow it and drop the old run.
  useEffect(() => {
    if (urlScenario && urlScenario !== scenario) {
      setScenario(urlScenario);
      setIndex(-1);
      setPlaying(false);
      setRawOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlScenario]);

  useEffect(() => {
    if (wantResult && !appliedResultLink.current && steps.length) {
      appliedResultLink.current = true;
      setIndex(steps.length - 1);
    }
  }, [wantResult, steps.length]);

  useEffect(() => {
    if (!playing || !steps.length) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setIndex((i) => Math.min(i + 1, last)), index < 0 ? 250 : duration);
    return () => window.clearTimeout(timer);
  }, [playing, index, last, duration, steps.length]);

  useEffect(() => {
    if (!finished || !revealOutcome.current) return;
    revealOutcome.current = false;
    const timer = window.setTimeout(
      () => outcomeRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
      350,
    );
    return () => window.clearTimeout(timer);
  }, [finished]);

  useEffect(() => {
    if (scenario !== "B" || priorCancel) return;
    let cancelled = false;
    fetch(`/recorded/${SCRIPTED_RUN}/B-healthy-cancel/06-cancel.json`, { cache: "force-cache" })
      .then((r) => (r.ok ? (r.json() as Promise<CancelResult>) : null))
      .then((v) => {
        if (!cancelled && v) setPriorCancel(v);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [scenario, priorCancel]);

  const scrollToStage = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    if (top > window.innerHeight * 0.55 || top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const select = useCallback(
    (id: ScenarioId) => {
      revealOutcome.current = false;
      setScenario(id);
      setIndex(-1);
      setPlaying(false);
      setRawOpen(false);
      router.replace(`/demo?scenario=${id}`, { scroll: false });
    },
    [router],
  );

  const play = useCallback(() => {
    if (finished) setIndex(-1);
    revealOutcome.current = true;
    setPlaying(true);
    scrollToStage();
  }, [finished, scrollToStage]);

  const pause = () => setPlaying(false);
  const next = () => {
    revealOutcome.current = true;
    setPlaying(false);
    setIndex((i) => Math.min(i + 1, last));
  };
  const restart = () => {
    revealOutcome.current = true;
    setIndex(-1);
    setPlaying(true);
    scrollToStage();
  };
  const skip = () => {
    revealOutcome.current = true;
    setPlaying(false);
    setIndex(last);
  };
  const reset = () => {
    revealOutcome.current = false;
    setPlaying(false);
    setIndex(-1);
    setRawOpen(false);
  };
  const tryAnother = () => {
    const nextId = IDS[(IDS.indexOf(scenario) + 1) % IDS.length];
    select(nextId);
    revealOutcome.current = true;
    setPlaying(true);
    scrollToStage();
  };
  const openRaw = () => {
    setRawOpen(true);
    window.setTimeout(() => rawRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const amount = data ? formatCkb(data.commitment.rebate_amount_shannons) : "1 CKB";
  const card = SCENARIO_CARDS.find((s) => s.id === scenario)!;
  const nextId = IDS[(IDS.indexOf(scenario) + 1) % IDS.length];

  return (
    <div className="space-y-5">
      {/* Hero: explanation, disclosure, scenarios, play */}
      <section className="psla-gradient relative overflow-hidden rounded-large p-5 text-white shadow-card md:p-7">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold tracking-wide"
              data-testid="replay-disclosure"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              Recorded replay of a real CKB testnet run · 15 Dec 2026 · no new payment is made
            </span>
            <h1 className="mt-3 text-[26px] font-bold leading-tight tracking-[-0.8px] md:text-[32px]">
              A performance rebate, funded before the service window — paid only on verified breach.
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-white/85 md:text-[15px]">
              The vendor locks the rebate in a Fiber hold invoice. Two signed probes report on the service. If the
              policy finds a breach, the buyer is paid; if not, the hold is cancelled.
            </p>
          </div>
          <div className="flex items-center gap-4 lg:flex-col lg:items-end">
            <div className="rounded-xl bg-white/15 px-4 py-2 text-left lg:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">Rebate on the line</p>
              <p className="text-[28px] font-bold leading-none tracking-[-1px]" data-testid="hero-amount">
                {amount}
              </p>
            </div>
            <button
              type="button"
              onClick={playing ? pause : play}
              disabled={!data}
              data-testid="play-demo"
              className="inline-flex items-center gap-2 rounded-control bg-white px-5 py-3 text-sm font-bold text-primary shadow-sm transition hover:bg-white/90 disabled:opacity-60"
            >
              {playing ? <Pause size={18} /> : <Play size={18} />}
              {playing ? "Pause" : finished ? `Replay scenario ${scenario}` : `Play demo · scenario ${scenario}`}
            </button>
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4" role="radiogroup" aria-label="Scenario">
          {SCENARIO_CARDS.map((s) => {
            const selected = s.id === scenario;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={selected}
                data-testid={`scenario-card-${s.id}`}
                onClick={() => select(s.id)}
                className={cn(
                  "rounded-xl border p-3 text-left transition",
                  selected
                    ? "border-white bg-white text-ink shadow-md"
                    : "border-white/25 bg-white/10 text-white hover:bg-white/20",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("text-xs font-bold", selected ? "text-primary" : "text-white/80")}>{s.id}</span>
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                      selected
                        ? s.tone === "good"
                          ? "bg-success-bg text-success"
                          : s.tone === "warn"
                            ? "bg-warning-bg text-warning"
                            : "bg-[#eceaf7] text-muted"
                        : "bg-white/15 text-white",
                    )}
                  >
                    {s.outcome}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold leading-snug">{s.title}</p>
                <p className={cn("mt-0.5 hidden text-xs sm:block", selected ? "text-muted" : "text-white/75")}>{s.summary}</p>
              </button>
            );
          })}
        </div>
      </section>

      {loadError ? (
        <Card>
          <p className="text-sm text-danger">Recorded capture could not be loaded: {loadError}</p>
        </Card>
      ) : null}

      {/* Stage */}
      <div
        ref={stageRef}
        className="scroll-mt-24 space-y-4"
        data-testid="stage"
        data-scenario={scenario}
        data-index={index}
        data-playing={playing ? "true" : "false"}
        data-finished={finished ? "true" : "false"}
      >
        <Card className={cn("!p-0 overflow-hidden", !playing && "psla-paused")}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <StatusBadge tone="soft" className="shrink-0 whitespace-nowrap">
                Recorded replay
              </StatusBadge>
              <p className="truncate text-sm font-semibold text-ink">
                Scenario {scenario} · {card.title}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" data-testid="controls">
              <ControlButton
                testId="ctl-play"
                label={playing ? "Pause" : finished ? "Replay" : "Play"}
                onClick={playing ? pause : play}
                disabled={!data}
                primary
              >
                {playing ? <Pause size={15} /> : <Play size={15} />}
              </ControlButton>
              <ControlButton testId="ctl-next" label="Next step" onClick={next} disabled={!data || finished}>
                <StepForward size={15} />
              </ControlButton>
              <ControlButton testId="ctl-restart" label="Restart" onClick={restart} disabled={!data}>
                <RotateCcw size={15} />
              </ControlButton>
              <ControlButton testId="ctl-skip" label="Skip to result" onClick={skip} disabled={!data || finished}>
                <SkipForward size={15} />
              </ControlButton>
              <ControlButton testId="ctl-reset" label="Reset" onClick={reset} disabled={!data || (index < 0 && !playing)}>
                <X size={15} />
              </ControlButton>
            </div>
          </div>
          <div className="h-1 w-full bg-primary-soft">
            <div
              className="h-full psla-gradient transition-[width] duration-500 ease-out"
              style={{ width: `${steps.length ? ((Math.min(index, last) + 1) / steps.length) * 100 : 0}%` }}
              data-testid="progress"
            />
          </div>

          <Journey
            nodes={view.nodes}
            connectors={view.connectors}
            focus={current?.focus ?? null}
            token={current?.token ?? null}
            stepKey={`${scenario}-${index}`}
            duration={duration}
            vendor={data?.commitment.vendor_id ?? "vendor-demo"}
            buyer={data?.commitment.buyer_id ?? "buyer-demo"}
          />
        </Card>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,1fr)] lg:items-start">
          <Card className="min-h-[240px]">
            <CurrentStep step={current} index={index} total={steps.length} scenario={scenario} onPlay={play} ready={!!data} />
          </Card>
          <Card>
            <Eyebrow>Recorded timeline (UTC)</Eyebrow>
            <ol className="mt-3" data-testid="timeline">
              {steps.map((s, i) => {
                const state = i < index ? "done" : i === index ? "current" : "pending";
                return (
                  <li key={`${scenario}-${s.key}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setIndex(i);
                      }}
                      className="group relative flex w-full items-start gap-3 border-l-2 border-[#ddd6fe] pb-3 pl-4 text-left last:border-transparent"
                      data-state={state}
                    >
                      <span
                        className={cn(
                          "absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-white transition-colors duration-300",
                          state === "done" ? "bg-success" : state === "current" ? "bg-primary psla-dot-pulse" : "bg-[#d9d2f7]",
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block text-[13px] font-semibold leading-snug transition-colors",
                            state === "pending" ? "text-muted/70" : "text-ink",
                          )}
                        >
                          {s.title}
                        </span>
                        <span className="block font-mono text-[11px] text-muted">{s.at ? formatClock(s.at) : "—"}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>

        <div ref={outcomeRef} className="scroll-mt-24">
        {finished && outcome && data ? (
          <Card focus className="psla-fade-up psla-hero">
            <div data-testid="outcome-panel" data-scenario={scenario}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <Eyebrow>Outcome · scenario {scenario} · recorded replay</Eyebrow>
                  <h2 className="mt-1 text-xl font-bold text-ink md:text-2xl">{outcome.headline}</h2>
                  <p className="mt-2 max-w-3xl text-sm text-muted">{outcome.explanation}</p>
                </div>
                <div className="rounded-xl border border-border bg-white px-4 py-3">
                  <p className="text-xs text-muted">Amount & outcome</p>
                  <p className="text-lg font-bold text-ink">{outcome.amount}</p>
                  <StatusBadge tone={outcome.tone} className="mt-1">
                    {outcome.outcomeLabel}
                  </StatusBadge>
                </div>
              </div>

              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                <Identity label="Vendor (payer)" value={data.commitment.vendor_id} />
                <Identity label="Buyer (recipient)" value={data.commitment.buyer_id} />
                <Identity label="Commitment" value={data.commitment.id} mono testId="outcome-commitment" />
              </div>

              {scenario === "B" ? (
                <div className="mt-4 rounded-lg border border-border bg-white/80 p-3 text-xs text-muted" data-testid="capacity-note">
                  <strong className="text-ink">Capacity restoration:</strong> not demonstrated by this 15 Dec run — the
                  vendor readback showed offered TLC {String(data.events.find((e) => e.kind === "cancelled")?.detail.before_offered_tlc ?? "—")}{" "}
                  before cancel.
                  {priorCancel ? (
                    <>
                      {" "}
                      A separate 13 Dec run recorded offered TLC {priorCancel.before_offered_tlc} →{" "}
                      {priorCancel.after_offered_tlc} after cancel ({formatCkb(priorCancel.offered_cleared_shannons ?? 0)}{" "}
                      released).{" "}
                      <a
                        href={`/recorded/${SCRIPTED_RUN}/B-healthy-cancel/06-cancel.json`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-primary hover:underline"
                      >
                        View that readback
                      </a>
                    </>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-5 flex flex-wrap gap-2">
                <Button href={`/buyer/${data.commitment.id}`}>
                  <UserRound size={16} />
                  View buyer certificate
                </Button>
                <Button href={`/app/verification/${data.commitment.id}`} variant="secondary">
                  <ScanSearch size={16} />
                  Inspect evidence
                </Button>
                {outcome.receipt ? (
                  <Button href={`/app/settlements/${data.commitment.id}`} variant="secondary">
                    <Lock size={16} />
                    View receipt
                  </Button>
                ) : null}
                <Button variant="secondary" onClick={restart}>
                  <RotateCcw size={16} />
                  Replay
                </Button>
                <Button variant="secondary" onClick={tryAnother}>
                  Try another scenario ({nextId})
                  <ArrowRight size={16} />
                </Button>
                <Button variant="ghost" onClick={openRaw}>
                  <FileJson size={16} />
                  Expand raw technical evidence
                </Button>
              </div>
            </div>
          </Card>
        ) : null}
        </div>

        <div ref={rawRef} className="scroll-mt-24">
          <Card>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 text-left"
              onClick={() => setRawOpen(!rawOpen)}
              aria-expanded={rawOpen}
              data-testid="raw-toggle"
            >
              <span>
                <Eyebrow>Raw technical evidence · scenario {scenario}</Eyebrow>
                <span className="mt-1 block text-sm text-muted">
                  Stored commitment, signed observations, verdict and events exactly as exported from the 15 Dec run.
                </span>
              </span>
              <span className="shrink-0 text-sm font-semibold text-primary">{rawOpen ? "Hide" : "Expand"}</span>
            </button>
            {rawOpen && data ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-muted">
                  Source:{" "}
                  <a
                    href={`/recorded/${CAPTURE_RUN}/scenarios.json`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-primary hover:underline"
                  >
                    /recorded/{CAPTURE_RUN}/scenarios.json
                  </a>{" "}
                  · network {capture?.network} · Fiber v{capture?.fiber_version} · app commit{" "}
                  {capture?.application_git_commit}
                </p>
                <pre
                  className="max-h-[420px] overflow-auto rounded-lg bg-[#f4f2fc] p-3 text-[11px] leading-relaxed"
                  data-testid="raw-json"
                >
                  {JSON.stringify(data, null, 2)}
                </pre>
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}

function ControlButton({
  children,
  label,
  onClick,
  disabled,
  primary,
  testId,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  testId: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-control px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40",
        primary ? "psla-gradient text-white" : "border border-border bg-white text-ink hover:bg-primary-soft/50",
      )}
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function Identity({ label, value, mono, testId }: { label: string; value: string; mono?: boolean; testId?: string }) {
  return (
    <div className="rounded-lg border border-border bg-white/80 px-3 py-2">
      <p className="text-xs text-muted">{label}</p>
      <p className={cn("font-semibold text-ink", mono && "break-all font-mono text-xs")} data-testid={testId}>
        {value}
      </p>
    </div>
  );
}

function CurrentStep({
  step,
  index,
  total,
  scenario,
  onPlay,
  ready,
}: {
  step: ReplayStep | null;
  index: number;
  total: number;
  scenario: ScenarioId;
  onPlay: () => void;
  ready: boolean;
}) {
  if (!step) {
    return (
      <div className="flex h-full flex-col justify-center" data-testid="current-step" data-step-key="idle">
        <Eyebrow>Ready</Eyebrow>
        <h3 className="mt-1 text-lg font-semibold text-ink">Press play to replay scenario {scenario}</h3>
        <p className="mt-1 max-w-lg text-sm text-muted">
          {total ? `${total} recorded steps, about ${Math.round((total * stepDurationMs(total)) / 1000)} seconds.` : "Loading recorded capture…"}{" "}
          Every timestamp, hash and signature shown comes from the stored testnet record.
        </p>
        <div className="mt-4">
          <Button onClick={onPlay} disabled={!ready}>
            <Play size={16} />
            Play
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div key={`${scenario}-${step.key}`} className="psla-fade-up" data-testid="current-step" data-step-key={step.key}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>
          Step {index + 1} of {total}
        </Eyebrow>
        <span className="font-mono text-[11px] text-muted" data-testid="step-time">
          {step.at ? `Recorded ${formatDay(step.at)} · ${formatClock(step.at)}` : "Time not recorded"}
        </span>
      </div>
      <h3 className="mt-1 text-lg font-semibold text-ink">{step.title}</h3>
      <p className="mt-1 text-sm text-muted">{step.detail}</p>
      {step.facts?.length ? (
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          {step.facts.map((f) => (
            <div key={f.label} className="rounded-lg bg-[#f7f5ff] px-3 py-2">
              <dt className="text-[11px] text-muted">{f.label}</dt>
              <dd className={cn("text-sm font-semibold text-ink", f.mono && "break-all font-mono text-[11px]")}>{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {step.observations?.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[440px] text-left text-xs" data-testid="observation-table">
            <thead>
              <tr className="text-muted">
                <th className="py-1 pr-2 font-semibold">Probe</th>
                <th className="py-1 pr-2 font-semibold">HTTP</th>
                <th className="py-1 pr-2 font-semibold">Latency</th>
                <th className="py-1 pr-2 font-semibold">Observed (UTC)</th>
                <th className="py-1 font-semibold">Ed25519 signature</th>
              </tr>
            </thead>
            <tbody>
              {step.observations.map((o) => (
                <tr key={o.observation_id} className="border-t border-border">
                  <td className="py-1.5 pr-2 font-semibold text-ink">{o.probe_id}</td>
                  <td className={cn("py-1.5 pr-2 font-bold", o.response_status >= 500 ? "text-danger" : "text-success")}>
                    {o.response_status}
                  </td>
                  <td className="py-1.5 pr-2 text-muted">{o.latency_ms >= 0 ? `${o.latency_ms} ms` : "—"}</td>
                  <td className="py-1.5 pr-2 font-mono text-muted">{formatClock(o.observed_at)}</td>
                  <td className="py-1.5 font-mono text-muted">{o.signature_hex ? shortId(o.signature_hex, 8) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

const NODE_META: { key: NodeKey; role: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { key: "vendor", role: "Vendor", icon: Building2 },
  { key: "hold", role: "Fiber conditional hold", icon: Lock },
  { key: "verifier", role: "Verifier · 2 signed probes", icon: ScanSearch },
  { key: "buyer", role: "Buyer", icon: UserRound },
];

const CONNECTOR_LABELS = ["funds the hold", "controls the unlock", "pays out"];

const TONE_CLASS: Record<NodeState["tone"], string> = {
  idle: "bg-[#eceaf7] text-muted",
  active: "bg-primary-soft text-primary",
  good: "bg-success-bg text-success",
  warn: "bg-warning-bg text-warning",
  bad: "bg-danger-bg text-danger",
  neutral: "bg-[#eceaf7] text-ink",
};

function Journey({
  nodes,
  connectors,
  focus,
  token,
  stepKey,
  duration,
  vendor,
  buyer,
}: {
  nodes: Record<NodeKey, NodeState>;
  connectors: Record<0 | 1 | 2, ConnectorState>;
  focus: NodeKey | null;
  token: { seg: 0 | 2; label: string } | null;
  stepKey: string;
  duration: number;
  vendor: string;
  buyer: string;
}) {
  const names: Record<NodeKey, string> = {
    vendor,
    hold: "Hold invoice",
    verifier: "availability-v1",
    buyer,
  };
  return (
    <div className="flex flex-col items-stretch gap-0 p-4 md:flex-row md:items-center md:p-6" data-testid="journey">
      {NODE_META.map((meta, i) => (
        <div key={meta.key} className="contents">
          <JourneyNode meta={meta} name={names[meta.key]} state={nodes[meta.key]} focused={focus === meta.key} />
          {i < 3 ? (
            <Connector
              state={connectors[i as 0 | 1 | 2]}
              label={CONNECTOR_LABELS[i]}
              token={token && token.seg === i ? token.label : null}
              stepKey={stepKey}
              duration={duration}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
}

function JourneyNode({
  meta,
  name,
  state,
  focused,
}: {
  meta: (typeof NODE_META)[number];
  name: string;
  state: NodeState;
  focused: boolean;
}) {
  const Icon = meta.icon;
  return (
    <div
      className={cn(
        "relative flex items-center gap-3 rounded-xl border bg-white p-3 transition-all duration-500 md:w-[158px] md:shrink-0 md:flex-col md:items-start xl:w-[184px]",
        focused ? "border-[#a78bfa] shadow-[0_0_0_4px_rgba(113,56,232,0.12)]" : "border-border",
      )}
      data-testid={`node-${meta.key}`}
      data-tone={state.tone}
    >
      <div
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-500",
          focused || state.tone !== "idle" ? "psla-gradient text-white" : "bg-primary-soft text-primary",
        )}
      >
        <Icon size={19} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-wide text-primary">{meta.role}</p>
        <p className="truncate text-sm font-semibold text-ink">{name}</p>
        <span
          className={cn(
            "mt-1 inline-flex max-w-full rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors duration-500",
            TONE_CLASS[state.tone],
          )}
          data-testid={`node-${meta.key}-status`}
        >
          <span className="truncate">{state.status}</span>
        </span>
      </div>
    </div>
  );
}

function Connector({
  state,
  label,
  token,
  stepKey,
  duration,
}: {
  state: ConnectorState;
  label: string;
  token: string | null;
  stepKey: string;
  duration: number;
}) {
  const style = { "--psla-dur": `${Math.round(duration * 0.8)}ms` } as React.CSSProperties;
  const fill =
    state === "done"
      ? "psla-gradient"
      : state === "flow"
        ? "psla-flow"
        : state === "stopped"
          ? "bg-[#d9d2f7]"
          : "bg-transparent";
  return (
    <div
      className="relative z-10 flex min-h-[36px] items-center justify-center md:min-h-0 md:min-w-[64px] md:flex-1 md:flex-col md:px-2"
      style={style}
    >
      {/* vertical track (mobile) */}
      <div className="relative h-9 w-1 rounded-full bg-[#ece8fb] md:hidden">
        <div className={cn("absolute inset-0 rounded-full transition-all duration-700", fill)} />
        {token ? (
          <div key={stepKey} className="psla-token-y absolute inset-x-0 top-0 h-full">
            <span className="absolute -left-[26px] top-0 -translate-y-1/2 whitespace-nowrap rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-white shadow">
              {token}
            </span>
          </div>
        ) : null}
      </div>
      <span className="ml-3 text-[11px] font-semibold text-muted md:hidden">
        {state === "stopped" ? `${label} — stopped` : label}
      </span>
      {/* horizontal track (desktop) */}
      <div className="relative hidden h-1 w-full rounded-full bg-[#ece8fb] md:block">
        <div className={cn("absolute inset-0 rounded-full transition-all duration-700", fill)} />
        {token ? (
          <div key={stepKey} className="psla-token-x absolute inset-y-0 left-0 w-full">
            <span className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-white shadow-md">
              {token}
            </span>
          </div>
        ) : null}
      </div>
      <span className="mt-2 hidden text-center text-[11px] font-semibold text-muted md:block">
        {state === "stopped" ? `${label} — stopped` : label}
      </span>
    </div>
  );
}
