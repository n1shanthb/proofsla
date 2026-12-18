import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileSearch,
  Lock,
  Scale,
  Shield,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, Eyebrow } from "@/components/ui/Card";
import { isRecordedHostMode } from "@/lib/runtime";

export default function LandingPage() {
  const recorded = isRecordedHostMode();
  return (
    <div className="min-h-screen bg-canvas">
      {recorded ? (
        <div
          role="note"
          data-testid="recorded-banner"
          className="border-b border-[#ddd6fe] bg-[#f1edff] px-4 py-2 text-center text-xs text-[#3b2a8c]"
        >
          <strong>Public recorded host.</strong> Everything here is sanitized historical evidence from the public CKB
          testnet (Fiber v0.10.1). Nothing on this site can start a payment.
        </div>
      ) : null}
      <div className="psla-hero border-b border-border">
        <header className="mx-auto flex max-w-[1180px] items-center justify-between px-6 py-7">
          <Image src="/brand/wordmark.svg" alt="ProofSLA" width={176} height={36} priority />
          <div className="flex items-center gap-4">
            <Link href="#how" className="hidden text-sm font-semibold text-muted hover:text-ink sm:inline">
              How it works
            </Link>
            <Button href="/app" variant="secondary">
              Open workspace
            </Button>
          </div>
        </header>

        <section className="mx-auto grid max-w-[1180px] items-center gap-12 px-6 pb-16 pt-10 lg:grid-cols-2 lg:gap-16 lg:pb-20 lg:pt-14">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[1.4px] text-primary">
              Commercial trust for digital services
            </p>
            <h1 className="mt-4 text-4xl font-bold leading-[1.1] tracking-[-2px] text-ink sm:text-5xl lg:text-[56px] lg:tracking-[-2.5px]">
              Performance promises,
              <span className="block text-primary">backed by money.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted sm:text-xl">
              Offer enterprise buyers upfront funded rebates they can verify — reserved as Fiber hold invoices before
              coverage, released only on agreed evidence, with receiver Paid confirmation. Not another discretionary
              credit ticket.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href="/demo">
                {recorded ? "Explore recorded demo" : "Explore live demo"}
                <ArrowRight size={18} />
              </Button>
              <Button href="#how" variant="secondary">
                How it works
              </Button>
            </div>
            <p className="mt-6 max-w-lg text-xs leading-relaxed text-muted">
              Research prototype on public CKB testnet only. Not insurance, not a regulated guarantee, and not production
              financial infrastructure.
            </p>
          </div>

          <Card focus className="relative overflow-hidden psla-hero">
            <div className="absolute -right-8 -top-8 opacity-20">
              <Image src="/brand/logo.svg" alt="" width={160} height={160} />
            </div>
            <Eyebrow>Funded service commitment</Eyebrow>
            <h2 className="mt-2 text-xl font-bold text-ink">Inference API · Availability</h2>
            <p className="mt-4 text-[30px] font-bold tracking-[-1px] text-ink">Capped rebate held</p>
            <p className="text-sm text-muted">Vendor funds before coverage — Open is not funded</p>
            <div className="mt-6 space-y-3">
              <FlowStep n="1" title="Vendor funding" text="Fiber hold invoice → Received readback" />
              <FlowStep n="2" title="Signed evidence" text="Demo probes · availability-v1 · UNKNOWN ≠ healthy" />
              <FlowStep n="3" title="Conditional compensation" text="Only BREACHED settles · healthy cancels hold" />
              <FlowStep n="4" title="Buyer-confirmed receipt" text="Receiver Paid readback, not UI optimism" />
            </div>
          </Card>
        </section>
      </div>

      <section className="border-b border-border bg-white py-16">
        <div className="mx-auto max-w-[1180px] px-6">
          <Eyebrow>The problem</Eyebrow>
          <h2 className="mt-2 text-2xl font-bold tracking-[-0.5px] text-ink sm:text-[28px]">
            Traditional SLA credits vs ProofSLA
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Card className="bg-[#faf9ff]">
              <h3 className="font-semibold text-ink">Traditional SLA</h3>
              <ul className="mt-4 space-y-3 text-sm text-muted">
                <li>After-the-fact discretionary credits</li>
                <li>Vendor-controlled tickets and monitoring</li>
                <li>No machine-checkable funding before service</li>
              </ul>
            </Card>
            <Card focus>
              <h3 className="font-semibold text-ink">ProofSLA</h3>
              <ul className="mt-4 space-y-3 text-sm text-ink">
                <li className="flex gap-2">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" />
                  Upfront funded rebate (Open is not funded)
                </li>
                <li className="flex gap-2">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" />
                  Deterministic policy on signed observations
                </li>
                <li className="flex gap-2">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" />
                  Receiver-confirmed Fiber Paid — never UI optimism
                </li>
              </ul>
            </Card>
          </div>
        </div>
      </section>

      <section id="how" className="border-b border-border py-16">
        <div className="mx-auto max-w-[1180px] px-6">
          <Eyebrow>Workflow</Eyebrow>
          <h2 className="mt-2 text-2xl font-bold text-ink sm:text-[28px]">One promise. Three verifiable steps.</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <StepCard icon={Lock} n="01" title="Commit funds" text="Reserve a specific rebate as a Fiber hold before coverage." />
            <StepCard icon={FileSearch} n="02" title="Evaluate evidence" text="Apply an agreed deterministic policy to signed observations." />
            <StepCard icon={Wallet} n="03" title="Confirm compensation" text="Settle on breach, cancel on healthy — confirm with receiver Paid." />
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-white py-16">
        <div className="mx-auto max-w-[1180px] px-6">
          <Eyebrow>Enterprise use</Eyebrow>
          <h2 className="mt-2 text-2xl font-bold text-ink">Built for AI infrastructure commercial teams</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Card>
              <Building2 className="text-primary" size={22} />
              <h3 className="mt-3 text-lg font-semibold">Vendors</h3>
              <p className="mt-2 text-sm text-muted">
                Inference and API providers who win enterprise deals by showing money reserved before service — accepting
                the real cost that hold invoices lock outbound channel liquidity for the coverage window.
              </p>
            </Card>
            <Card>
              <Scale className="text-primary" size={22} />
              <h3 className="mt-3 text-lg font-semibold">Buyers</h3>
              <p className="mt-2 text-sm text-muted">
                Enterprise customers who need coverage, funding, trigger conditions, release authority, and actual Paid
                receipt — and who treat incomplete evidence as unresolved, not as success.
              </p>
            </Card>
          </div>
        </div>
      </section>

      <section className="border-b border-border py-16">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div>
              <Eyebrow>Fiber integration</Eyebrow>
              <h2 className="mt-2 text-2xl font-bold text-ink">Hold invoices on public CKB testnet</h2>
              <p className="mt-3 text-muted">
                ProofSLA uses Fiber v0.10.1 hold invoices. Coverage is funded only after Received. Settlement releases a
                verifier-controlled preimage. Healthy windows cancel the hold; capacity is restored only when Fiber
                readback confirms — cancel is not assumed restore. Short hold windows today; long commercial months would
                need sequential funded renewals (not auto-implemented).
              </p>
              <ul className="mt-4 space-y-2 text-sm text-muted">
                <li className="flex gap-2">
                  <Shield size={16} className="mt-0.5 text-primary" /> Mainnet disabled in application config
                </li>
                <li className="flex gap-2">
                  <Shield size={16} className="mt-0.5 text-primary" /> Demo probe keys are operator-controlled — not org-independent monitors
                </li>
                <li className="flex gap-2">
                  <Shield size={16} className="mt-0.5 text-primary" /> UNKNOWN never settles and never means SLA met
                </li>
              </ul>
            </div>
            <Card className="psla-hero">
              <Eyebrow>Interactive demo</Eyebrow>
              <h3 className="mt-2 text-xl font-bold text-ink">See breach, healthy, conflict, and replay</h3>
              <p className="mt-2 text-sm text-muted">
                {recorded
                  ? "This public site replays recorded evidence only. Live testnet operations run on a private operator machine."
                  : "Live testnet operations or recorded evidence — modes stay explicitly separated."}
              </p>
              <div className="mt-6">
                <Button href="/demo">
                  Open judge demo
                  <ArrowRight size={18} />
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-[1180px] px-6 py-8 text-center text-xs text-muted">
        ProofSLA · testnet research prototype · demo probes ≠ independent commercial monitors · no public list pricing ·
        no fabricated customers or audited claims
      </footer>
    </div>
  );
}

function FlowStep({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <div className="flex gap-3 rounded-xl border border-border bg-white/80 px-3 py-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
        {n}
      </span>
      <div>
        <p className="text-sm font-semibold text-ink">{title}</p>
        <p className="text-xs text-muted">{text}</p>
      </div>
    </div>
  );
}

function StepCard({
  icon: Icon,
  n,
  title,
  text,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  n: string;
  title: string;
  text: string;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-primary">{n}</span>
        <Icon size={20} className="text-primary" />
      </div>
      <h3 className="mt-4 font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm text-muted">{text}</p>
    </Card>
  );
}
