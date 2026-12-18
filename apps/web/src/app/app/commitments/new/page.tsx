"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment, CommitmentCreate, FiberStatus } from "@/lib/types";
import { isFundedCoverage } from "@/lib/types";
import { vendorChannelSummary } from "@/lib/fiber";
import { formatCkb, formatClock } from "@/lib/utils";
import { isRecordedHostMode } from "@/lib/runtime";
import { loadCapture, type CaptureScenario } from "@/lib/recorded-api";
import { Button } from "@/components/ui/Button";
import { Card, Eyebrow } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Stepper } from "@/components/ui/Stepper";
import { StatusBadge, fiberTone } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/EmptyState";

const DEMO_HEALTH = process.env.NEXT_PUBLIC_DEMO_URL
  ? `${process.env.NEXT_PUBLIC_DEMO_URL.replace(/\/$/, "")}/health`
  : "http://127.0.0.1:8100/health";

const STEPS = [
  { id: "service", label: "Service agreement" },
  { id: "rebate", label: "Rebate & coverage" },
  { id: "policy", label: "Verification policy" },
  { id: "review", label: "Review" },
  { id: "fund", label: "Fund hold" },
  { id: "confirm", label: "Confirm Received" },
];

type FormState = {
  vendor_id: string;
  buyer_id: string;
  covered_service: string;
  covered_endpoint: string;
  rebate_ckb: string;
  hours: string;
  decision_hours: string;
};

export default function NewCommitmentPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [fiber, setFiber] = useState<FiberStatus | null>(null);
  const [commitment, setCommitment] = useState<Commitment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<FormState>({
    vendor_id: "vendor-demo",
    buyer_id: "buyer-demo",
    covered_service: "proofsla-demo",
    covered_endpoint: DEMO_HEALTH,
    rebate_ckb: "1",
    hours: "2",
    decision_hours: "3",
  });

  const recorded = isRecordedHostMode();
  const [example, setExample] = useState<CaptureScenario | null>(null);

  const loadFiber = useCallback(async () => {
    try {
      setFiber(await api.fiberStatus());
    } catch {
      setFiber(null);
    }
  }, []);

  useEffect(() => {
    void loadFiber();
  }, [loadFiber]);

  useEffect(() => {
    if (!recorded) return;
    let cancelled = false;
    loadCapture()
      .then((cap) => {
        if (!cancelled) setExample(cap.scenarios.A ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [recorded]);

  const channel = vendorChannelSummary(fiber);
  const rebateShannons = useMemo(() => Math.round(parseFloat(form.rebate_ckb || "0") * 1e8), [form.rebate_ckb]);

  function buildBody(): CommitmentCreate {
    const now = new Date();
    const start = new Date(now.getTime() - 5 * 60 * 1000);
    const end = new Date(now.getTime() + Number(form.hours) * 3600 * 1000);
    const decision = new Date(now.getTime() + Number(form.decision_hours) * 3600 * 1000);
    return {
      vendor_id: form.vendor_id,
      buyer_id: form.buyer_id,
      covered_endpoint: form.covered_endpoint,
      covered_service: form.covered_service,
      coverage_start: start.toISOString(),
      coverage_end: end.toISOString(),
      decision_deadline: decision.toISOString(),
      rebate_amount_shannons: rebateShannons,
      asset: "CKB",
      network: "testnet",
      policy_version: "availability-v1",
      expected_probe_ids: ["probe-a", "probe-b"],
      expected_probe_pubkeys: {},
    };
  }

  async function createDraft() {
    setBusy(true);
    setError(null);
    try {
      const c = await api.createCommitment(buildBody());
      setCommitment(c);
      setStep(4);
      void loadFiber();
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function fundHold() {
    if (!commitment) return;
    setBusy(true);
    setError(null);
    try {
      const c = await api.fund(commitment.id);
      setCommitment(c);
      setStep(5);
      void loadFiber();
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Fund failed");
    } finally {
      setBusy(false);
    }
  }

  async function refreshReceived() {
    if (!commitment) return;
    setBusy(true);
    setError(null);
    try {
      const c = await api.refresh(commitment.id);
      setCommitment(c);
      if (isFundedCoverage(c)) {
        router.push(`/app/commitments/${c.id}`);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Refresh failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={recorded ? "Read-only walkthrough" : undefined}
        title="Create commitment"
        description={
          recorded
            ? "The six steps a vendor follows. Nothing is submitted from this public site; the funding steps show what the recorded 15 Dec testnet run returned."
            : "Guided funding workflow — Open is not funded until Fiber reports Received."
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
        <div className="space-y-4">
          {error ? <ErrorState title="Step failed" message={error} /> : null}

          {step < 4 ? (
            <Card>
              <Eyebrow>Step {step + 1}</Eyebrow>
              <h2 className="mt-1 text-lg font-semibold text-ink">{STEPS[step].label}</h2>
              <p className="mt-1 text-sm text-muted">{stepHint(step)}</p>
              <div className="mt-5">
                <WizardFields step={step} form={form} setForm={setForm} />
              </div>
              <div className="mt-6 flex justify-between">
                <Button variant="ghost" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>
                  Back
                </Button>
                {step < 3 ? (
                  <Button onClick={() => setStep(step + 1)}>Continue</Button>
                ) : recorded ? (
                  <Button onClick={() => setStep(4)}>Continue to funding (walkthrough)</Button>
                ) : (
                  <Button disabled={busy} onClick={createDraft}>
                    {busy ? "Creating…" : "Create draft"}
                  </Button>
                )}
              </div>
            </Card>
          ) : null}

          {recorded && step >= 4 ? (
            <RecordedFundingStep step={step} example={example} onBack={() => setStep(step - 1)} onNext={() => setStep(5)} />
          ) : null}

          {step === 4 && commitment ? (
            <Card>
              <Eyebrow>Fund</Eyebrow>
              <h2 className="mt-1 text-lg font-semibold text-ink">Create Fiber hold invoice</h2>
              <p className="mt-2 text-sm text-muted">
                Current invoice state:{" "}
                <StatusBadge tone={fiberTone(commitment.fiber_status)}>{commitment.fiber_status}</StatusBadge>
              </p>
              <p className="mt-2 text-sm text-muted">
                Funding is established only after receiver <strong className="text-ink">Received</strong> — not when the
                invoice is Open.
              </p>
              <div className="mt-5">
                <Button disabled={busy} onClick={fundHold}>
                  {busy ? "Funding…" : "Fund hold"}
                </Button>
              </div>
            </Card>
          ) : null}

          {step === 5 && commitment ? (
            <Card focus>
              <Eyebrow>Confirm</Eyebrow>
              <h2 className="mt-1 text-lg font-semibold text-ink">Independently confirm Received</h2>
              <p className="mt-2 text-sm text-muted">
                Refresh Fiber readbacks. Activation is blocked until funded coverage is established.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <StatusBadge tone={fiberTone(commitment.fiber_status)}>{commitment.fiber_status}</StatusBadge>
                <StatusBadge tone="soft">{commitment.commercial_status}</StatusBadge>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button disabled={busy} onClick={refreshReceived}>
                  {busy ? "Checking…" : "Refresh & confirm"}
                </Button>
                <Button variant="secondary" href={`/app/commitments/${commitment.id}`}>
                  Open detail
                </Button>
              </div>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <Eyebrow>Progress</Eyebrow>
            <div className="mt-4">
              <Stepper steps={STEPS} current={step} />
            </div>
          </Card>
          <Card className="psla-hero">
            <Eyebrow>Agreement summary</Eyebrow>
            <div className="mt-3 psla-detail-grid">
              <div>
                <span>Service</span>
                <strong>{form.covered_service}</strong>
              </div>
              <div>
                <span>Proposed rebate</span>
                <strong>{formatCkb(rebateShannons)}</strong>
              </div>
              <div>
                <span>Coverage</span>
                <strong>{form.hours}h window</strong>
              </div>
              <div>
                <span>Policy</span>
                <strong>availability-v1</strong>
              </div>
              <div>
                <span>{recorded ? "Local balance (13 Dec snapshot)" : "Local balance"}</span>
                <strong>{formatCkb(channel.localBalance)}</strong>
              </div>
              <div>
                <span>{recorded ? "Offered TLC (13 Dec snapshot)" : "Offered TLC (held)"}</span>
                <strong>{formatCkb(channel.offeredTlc)}</strong>
              </div>
              <div>
                <span>Vendor / buyer</span>
                <strong>
                  {form.vendor_id} / {form.buyer_id}
                </strong>
              </div>
              <div>
                <span>Probes</span>
                <strong>probe-a · probe-b (demo)</strong>
              </div>
            </div>
            {commitment?.invoice_hash ? (
              <p className="mt-4 break-all font-mono text-[11px] text-muted">Invoice {commitment.invoice_hash}</p>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}

function RecordedFundingStep({
  step,
  example,
  onBack,
  onNext,
}: {
  step: number;
  example: CaptureScenario | null;
  onBack: () => void;
  onNext: () => void;
}) {
  const ev = (kind: string) => example?.events.find((e) => e.kind === kind) ?? null;
  const open = ev("invoice_open");
  const sent = ev("send_payment_submitted");
  const received = ev("funded_received");
  const activated = ev("coverage_activated");
  const hash = typeof open?.detail.payment_hash === "string" ? open.detail.payment_hash : null;

  if (step === 4) {
    return (
      <Card>
        <Eyebrow>Step 5 · walkthrough</Eyebrow>
        <h2 className="mt-1 text-lg font-semibold text-ink">Fund the hold</h2>
        <p className="mt-2 text-sm text-muted">
          In a live deployment, this step creates a Fiber hold invoice on the buyer&apos;s node and the vendor&apos;s node
          pays it. The invoice starts as <strong className="text-ink">Open</strong>, which is not funded. Here is what the
          recorded run returned:
        </p>
        <ul className="mt-4 space-y-2 text-sm" data-testid="walkthrough-fund">
          <WalkRow label="Hold invoice Open" at={open?.created_at} />
          <WalkRow label="Vendor payment submitted" at={sent?.created_at} />
        </ul>
        {hash ? <p className="mt-3 break-all font-mono text-[11px] text-muted">Payment hash {hash}</p> : null}
        <div className="mt-6 flex justify-between">
          <Button variant="ghost" onClick={onBack}>
            Back
          </Button>
          <Button onClick={onNext}>Next: confirm Received</Button>
        </div>
      </Card>
    );
  }
  return (
    <Card focus>
      <Eyebrow>Step 6 · walkthrough</Eyebrow>
      <h2 className="mt-1 text-lg font-semibold text-ink">Confirm Received</h2>
      <p className="mt-2 text-sm text-muted">
        Coverage counts as funded only once the receiving node reports <strong className="text-ink">Received</strong>.
        In the recorded run:
      </p>
      <ul className="mt-4 space-y-2 text-sm" data-testid="walkthrough-received">
        <WalkRow label="Receiver reported Received" at={received?.created_at} />
        <WalkRow label="Coverage activated" at={activated?.created_at} />
      </ul>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button href="/demo?scenario=A">Watch the full run in the guided demo</Button>
        {example ? (
          <Button variant="secondary" href={`/app/commitments/${example.commitment.id}`}>
            Open the recorded commitment
          </Button>
        ) : null}
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
      </div>
    </Card>
  );
}

function WalkRow({ label, at }: { label: string; at: string | null | undefined }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#f7f5ff] px-3 py-2">
      <span className="font-semibold text-ink">{label}</span>
      <span className="font-mono text-xs text-muted">{at ? formatClock(at) : "—"}</span>
    </li>
  );
}

function stepHint(step: number): string {
  switch (step) {
    case 0:
      return "Define the controlled demo endpoint and service identity persisted by the API.";
    case 1:
      return "Set rebate amount (CKB), coverage window, and decision deadline.";
    case 2:
      return "Availability-v1 with two demonstration probe processes — not commercial monitors.";
    case 3:
      return "Review fields the backend can persist and enforce, then create a draft commitment.";
    default:
      return "";
  }
}

function WizardFields({
  step,
  form,
  setForm,
}: {
  step: number;
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
}) {
  if (step === 0) {
    return (
      <fieldset className="space-y-3">
        <label className="block text-sm font-semibold">
          Service name
          <input
            className="mt-1.5 w-full rounded-control border border-border px-3 py-2.5 font-normal"
            value={form.covered_service}
            onChange={(e) => setForm({ ...form, covered_service: e.target.value })}
          />
        </label>
        <label className="block text-sm font-semibold">
          Endpoint (controlled demo)
          <input
            className="mt-1.5 w-full rounded-control border border-border px-3 py-2.5 font-mono text-xs font-normal"
            value={form.covered_endpoint}
            onChange={(e) => setForm({ ...form, covered_endpoint: e.target.value })}
          />
        </label>
      </fieldset>
    );
  }
  if (step === 1) {
    return (
      <fieldset className="space-y-3">
        <label className="block text-sm font-semibold">
          Rebate (CKB)
          <input
            type="number"
            min="0.01"
            step="0.01"
            className="mt-1.5 w-full rounded-control border border-border px-3 py-2.5 font-normal"
            value={form.rebate_ckb}
            onChange={(e) => setForm({ ...form, rebate_ckb: e.target.value })}
          />
        </label>
        <label className="block text-sm font-semibold">
          Coverage window (hours)
          <input
            type="number"
            className="mt-1.5 w-full rounded-control border border-border px-3 py-2.5 font-normal"
            value={form.hours}
            onChange={(e) => setForm({ ...form, hours: e.target.value })}
          />
        </label>
        <label className="block text-sm font-semibold">
          Decision deadline (hours from now)
          <input
            type="number"
            className="mt-1.5 w-full rounded-control border border-border px-3 py-2.5 font-normal"
            value={form.decision_hours}
            onChange={(e) => setForm({ ...form, decision_hours: e.target.value })}
          />
        </label>
      </fieldset>
    );
  }
  if (step === 2) {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-[#faf9ff] p-4 text-sm text-muted">
        <p>
          Policy: <strong className="text-ink">availability-v1</strong>
        </p>
        <p>
          Demo probes: <code className="text-ink">probe-a</code>, <code className="text-ink">probe-b</code>
        </p>
        <p>Pubkeys are bound at observation time; conflicting or stale evidence never settles.</p>
      </div>
    );
  }
  return (
    <div className="psla-detail-grid text-sm">
      <div>
        <span>Rebate</span>
        <strong>{formatCkb(Math.round(parseFloat(form.rebate_ckb) * 1e8))}</strong>
      </div>
      <div>
        <span>Network</span>
        <strong>testnet · CKB</strong>
      </div>
      <div>
        <span>Buyer / vendor</span>
        <strong>
          {form.buyer_id} / {form.vendor_id}
        </strong>
      </div>
      <div>
        <span>Endpoint</span>
        <strong className="font-mono text-xs">{form.covered_endpoint}</strong>
      </div>
    </div>
  );
}
