"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import type { Commitment, CommitmentCreate, FiberStatus } from "@/lib/types";
import { isFundedCoverage } from "@/lib/types";
import { vendorChannelSummary } from "@/lib/fiber";
import { formatCkb } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Card, Eyebrow } from "@/components/ui/Card";
import { StatusBadge, fiberTone } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/EmptyState";

const DEMO_HEALTH = process.env.NEXT_PUBLIC_DEMO_URL
  ? `${process.env.NEXT_PUBLIC_DEMO_URL.replace(/\/$/, "")}/health`
  : "http://127.0.0.1:8100/health";

const STEPS = ["Service", "Rebate & window", "Policy & probes", "Review", "Fund", "Confirm"] as const;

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

  const channel = vendorChannelSummary(fiber);

  function buildBody(): CommitmentCreate {
    const now = new Date();
    const start = new Date(now.getTime() - 5 * 60 * 1000);
    const end = new Date(now.getTime() + Number(form.hours) * 3600 * 1000);
    const decision = new Date(now.getTime() + Number(form.decision_hours) * 3600 * 1000);
    const rebate = Math.round(parseFloat(form.rebate_ckb || "0") * 1e8);
    return {
      vendor_id: form.vendor_id,
      buyer_id: form.buyer_id,
      covered_endpoint: form.covered_endpoint,
      covered_service: form.covered_service,
      coverage_start: start.toISOString(),
      coverage_end: end.toISOString(),
      decision_deadline: decision.toISOString(),
      rebate_amount_shannons: rebate,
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
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Wizard</p>
        <h1 className="text-3xl font-bold text-ink">Create commitment</h1>
      </div>

      <Card>
        <Eyebrow>Channel capacity</Eyebrow>
        <p className="mt-2 text-sm text-muted">
          Local balance {formatCkb(channel.localBalance)} · Offered TLC {formatCkb(channel.offeredTlc)}
        </p>
        <p className="mt-1 text-xs text-muted">Demo endpoint: {form.covered_endpoint}</p>
      </Card>

      <WizardStepper step={step} />

      {error ? <ErrorState title="Step failed" message={error} /> : null}

      {step < 4 ? (
        <WizardForms step={step} form={form} setForm={setForm} setStep={setStep} busy={busy} onCreate={createDraft} />
      ) : null}

      {step === 4 && commitment ? (
        <Card>
          <h2 className="font-semibold text-ink">Fund Fiber hold</h2>
          <p className="mt-2 text-sm text-muted">
            Invoice state:{" "}
            <StatusBadge tone={fiberTone(commitment.fiber_status)}>{commitment.fiber_status}</StatusBadge>
            {" — "}
            Open means the hold is not yet funded; Received confirms payer capacity is committed.
          </p>
          <div className="mt-4 flex gap-2">
            <Button disabled={busy} onClick={fundHold}>
              {busy ? "Funding…" : "Fund hold"}
            </Button>
          </div>
        </Card>
      ) : null}

      {step === 5 && commitment ? (
        <Card focus>
          <h2 className="font-semibold text-ink">Confirm Received</h2>
          <p className="mt-2 text-sm text-muted">
            Refresh from Fiber receiver readback. Funded coverage is shown only after{" "}
            <strong className="text-ink">RECEIVED</strong> and commercial <strong className="text-ink">FUNDED</strong>.
          </p>
          <p className="mt-3">
            <StatusBadge tone={fiberTone(commitment.fiber_status)}>{commitment.fiber_status}</StatusBadge>{" "}
            <StatusBadge tone="soft">{commitment.commercial_status}</StatusBadge>
          </p>
          <ConfirmButtons busy={busy} refreshReceived={refreshReceived} id={commitment.id} />
        </Card>
      ) : null}
    </div>
  );
}

function WizardStepper({ step }: { step: number }) {
  return (
    <ol className="flex flex-wrap gap-2 text-xs font-semibold text-muted">
      {STEPS.map((label, i) => (
        <li
          key={label}
          className={`rounded-md px-2 py-1 ${i <= step ? "bg-primary-soft text-primary" : "bg-border/40"}`}
        >
          {i + 1}. {label}
        </li>
      ))}
    </ol>
  );
}

function ConfirmButtons({
  busy,
  refreshReceived,
  id,
}: {
  busy: boolean;
  refreshReceived: () => void;
  id: string;
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <Button disabled={busy} onClick={refreshReceived}>
        {busy ? "Checking…" : "Refresh & confirm"}
      </Button>
      <Button variant="secondary" href={`/app/commitments/${id}`}>
        Open detail
      </Button>
    </div>
  );
}

function WizardForms({
  step,
  form,
  setForm,
  setStep,
  busy,
  onCreate,
}: {
  step: number;
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  setStep: (n: number) => void;
  busy: boolean;
  onCreate: () => void;
}) {
  return (
    <Card>
      {step === 0 ? (
        <fieldset className="space-y-3">
          <label className="block text-sm">
            Service name
            <input
              className="mt-1 w-full rounded-control border border-border px-3 py-2"
              value={form.covered_service}
              onChange={(e) => setForm({ ...form, covered_service: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Endpoint (controlled demo)
            <input
              className="mt-1 w-full rounded-control border border-border px-3 py-2 font-mono text-xs"
              value={form.covered_endpoint}
              onChange={(e) => setForm({ ...form, covered_endpoint: e.target.value })}
            />
          </label>
        </fieldset>
      ) : null}
      {step === 1 ? (
        <fieldset className="space-y-3">
          <label className="block text-sm">
            Rebate (CKB)
            <input
              type="number"
              min="0.01"
              step="0.01"
              className="mt-1 w-full rounded-control border border-border px-3 py-2"
              value={form.rebate_ckb}
              onChange={(e) => setForm({ ...form, rebate_ckb: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Coverage window (hours)
            <input
              type="number"
              className="mt-1 w-full rounded-control border border-border px-3 py-2"
              value={form.hours}
              onChange={(e) => setForm({ ...form, hours: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Decision deadline (hours from now)
            <input
              type="number"
              className="mt-1 w-full rounded-control border border-border px-3 py-2"
              value={form.decision_hours}
              onChange={(e) => setForm({ ...form, decision_hours: e.target.value })}
            />
          </label>
        </fieldset>
      ) : null}
      {step === 2 ? (
        <div className="space-y-2 text-sm text-muted">
          <p>
            Policy: <strong className="text-ink">availability-v1</strong>
          </p>
          <p>
            Demo probes: <code className="text-ink">probe-a</code>, <code className="text-ink">probe-b</code> (server-side
            demo processes, not commercial monitors).
          </p>
          <p>Expected probe pubkeys: empty at create — signatures validated when bound.</p>
        </div>
      ) : null}
      {step === 3 ? (
        <div className="space-y-2 text-sm">
          <p>
            Rebate: <strong>{formatCkb(Math.round(parseFloat(form.rebate_ckb) * 1e8))}</strong>
          </p>
          <p>
            Buyer / vendor: {form.buyer_id} / {form.vendor_id}
          </p>
          <p className="text-muted">Network: testnet · Asset CKB</p>
        </div>
      ) : null}
      <WizardNav step={step} setStep={setStep} busy={busy} onCreate={onCreate} />
    </Card>
  );
}

function WizardNav({
  step,
  setStep,
  busy,
  onCreate,
}: {
  step: number;
  setStep: (n: number) => void;
  busy: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="mt-6 flex justify-between">
      <Button variant="ghost" disabled={step === 0 || busy} onClick={() => setStep(step - 1)}>
        Back
      </Button>
      {step < 3 ? (
        <Button onClick={() => setStep(step + 1)}>Continue</Button>
      ) : (
        <Button disabled={busy} onClick={onCreate}>
          {busy ? "Creating…" : "Create draft"}
        </Button>
      )}
    </div>
  );
}