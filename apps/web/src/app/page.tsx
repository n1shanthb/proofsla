import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Ban,
  Building2,
  CheckCircle2,
  FileSearch,
  Gauge,
  Lock,
  Scale,
  Shield,
  Timer,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[var(--psla-surface)]">
      <div className="psla-hero">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
          <Image src="/brand/wordmark.svg" alt="ProofSLA" width={160} height={34} priority />
          <div className="flex items-center gap-3">
            <Button href="/demo" variant="secondary">
              Judge demo
            </Button>
            <Button href="/app">Open console</Button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-6 pb-16 pt-10">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                CKB testnet · Fiber v0.10.1
              </p>
              <h1 className="mt-4 text-4xl font-bold tracking-tight text-ink md:text-5xl">
                Performance promises,
                <span className="block bg-gradient-to-r from-[#9638e9] to-[#6028e8] bg-clip-text text-transparent">
                  backed by money.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted">
                Give enterprise customers independently verifiable, financially backed service commitments. When a
                qualifying service failure occurs, compensation follows the agreed evidence rather than another support
                ticket.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button href="/demo">
                  Explore live demo
                  <ArrowRight size={18} />
                </Button>
                <Button href="#how-it-works" variant="secondary">
                  How it works
                </Button>
              </div>
              <p className="mt-8 max-w-xl rounded-lg border border-warning/30 bg-warning-bg/50 px-4 py-3 text-sm text-warning">
                Research prototype on public CKB testnet only. Not insurance, not a regulated guarantee, and not
                production financial infrastructure. Free testnet assets only.
              </p>
            </div>
            <div className="relative rounded-large border border-border bg-white/80 p-8 shadow-card">
              <Image
                src="/brand/logo.svg"
                alt=""
                width={200}
                height={200}
                className="mx-auto w-full max-w-[200px]"
              />
              <ul className="mt-6 space-y-4">
                <Feature
                  icon={Wallet}
                  title="Funded before delivery"
                  text="Coverage is shown as funded only after Fiber reports Received."
                />
                <Feature
                  icon={Shield}
                  title="Evidence-bound settlement"
                  text="Conflicting or stale probes never trigger payment."
                />
                <Feature
                  icon={Scale}
                  title="Commercial lifecycle"
                  text="Separate commercial, evidence, and Fiber payment state — never collapsed."
                />
              </ul>
            </div>
          </div>
        </main>
      </div>

      <section className="border-t border-border bg-white py-16">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow>The problem</Eyebrow>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold text-ink">
            Traditional SLA compensation rarely reaches the buyer.
          </h2>
          <p className="mt-4 max-w-2xl text-muted">
            Enterprise SLAs often depend on vendor-controlled tickets, opaque monitoring, and discretionary credits.
            Buyers cannot independently verify whether a failure qualified, and vendors cannot prove funds were reserved
            before service began.
          </p>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <ProblemCard
              title="After-the-fact credits"
              text="Compensation is negotiated after an outage, not reserved when the commitment is made."
            />
            <ProblemCard
              title="Self-reported evidence"
              text="Monitoring is controlled by the same party that decides whether a rebate is owed."
            />
            <ProblemCard
              title="No financial readback"
              text="Buyers lack a machine-checkable record that funds moved according to the contract."
            />
          </div>
        </div>
      </section>

      <section id="how-it-works" className="border-t border-border py-16">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold text-ink">
            Funded commitments, independent evidence, conditional settlement.
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <StepCard
              n="01"
              icon={Lock}
              title="Funded before service begins"
              text="The vendor creates a Fiber hold invoice for a capped rebate. Coverage is marked funded only after a Received readback — Open is not enough."
            />
            <StepCard
              n="02"
              icon={FileSearch}
              title="Independent evidence"
              text="Demonstration probes produce signed observations against the covered endpoint. Policy evaluation decides breach, healthy, or unresolved — never a silent success."
            />
            <StepCard
              n="03"
              icon={CheckCircle2}
              title="Conditional settlement"
              text="A valid breach can authorize settlement to the buyer. A healthy window cancels the hold. Conflicting evidence stays unresolved without payment."
            />
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-white py-16">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow>Product workflow</Eyebrow>
          <h2 className="mt-2 text-3xl font-bold text-ink">From agreement to receipt.</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              "Create commitment with coverage window and rebate amount",
              "Fund the hold and confirm Fiber Received",
              "Activate coverage; collect signed probe observations",
              "Evaluate policy → settle, cancel, or leave unresolved",
            ].map((label, i) => (
              <li key={label} className="rounded-xl border border-border bg-[var(--psla-surface)] p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-primary">Step {i + 1}</p>
                <p className="mt-2 text-sm font-medium text-ink">{label}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-border py-16">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow>Who it is for</Eyebrow>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold text-ink">
            Built for AI infrastructure providers and their enterprise buyers.
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <AudienceCard
              icon={Building2}
              title="Vendors"
              text="US and European inference, API, and data-plane operators who need commercially credible, financially reserved SLAs without discretionary credit theater."
            />
            <AudienceCard
              icon={Scale}
              title="Buyers"
              text="Enterprise customers who need to see what is covered, whether funds are held, which condition triggers payment, and whether compensation was actually received."
            />
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-white py-16">
        <div className="mx-auto max-w-6xl px-6">
          <Eyebrow>Testnet limitations</Eyebrow>
          <h2 className="mt-2 text-3xl font-bold text-ink">Transparent about what this is — and is not.</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            <LimitItem
              icon={Ban}
              text="Public CKB testnet only. Mainnet is disabled. Free faucet assets; no production money movement."
            />
            <LimitItem
              icon={Timer}
              text="Demonstration probe processes, not independent commercial monitoring organizations."
            />
            <LimitItem
              icon={Shield}
              text="No claim of existing customers, audited security, validated revenue, or production insurance."
            />
            <LimitItem
              icon={Gauge}
              text="Availability-v1 policy today. Latency, throughput, and data freshness are planned expansions — not shipped."
            />
          </ul>
        </div>
      </section>

      <section className="border-t border-border py-16">
        <div className="mx-auto max-w-6xl px-6 text-center">
          <h2 className="text-3xl font-bold text-ink">See the lifecycle on live Fiber testnet.</h2>
          <p className="mx-auto mt-3 max-w-xl text-muted">
            Run contractual breach, healthy cancel, conflicting evidence, and replay reconciliation — or inspect recorded
            testnet evidence when nodes are offline.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href="/demo">
              Explore live demo
              <ArrowRight size={18} />
            </Button>
            <Button href="/app" variant="secondary">
              Open vendor console
            </Button>
          </div>
          <p className="mt-6 text-sm text-muted">
            Prefer a buyer view? Open any commitment from the console, or go to{" "}
            <Link href="/app/commitments" className="font-medium text-primary hover:underline">
              Commitments
            </Link>
            .
          </p>
        </div>
      </section>

      <footer className="border-t border-border bg-white/60 py-8 text-center text-sm text-muted">
        ProofSLA · testnet research · demonstration probes are not independent commercial monitors
      </footer>
    </div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{children}</p>;
}

function Feature({
  icon: Icon,
  title,
  text,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon size={18} />
      </span>
      <div>
        <p className="font-semibold text-ink">{title}</p>
        <p className="text-sm text-muted">{text}</p>
      </div>
    </li>
  );
}

function ProblemCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-border bg-[var(--psla-surface)] p-5">
      <h3 className="font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm text-muted">{text}</p>
    </div>
  );
}

function StepCard({
  n,
  icon: Icon,
  title,
  text,
}: {
  n: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-white p-6 shadow-card">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-primary">{n}</span>
        <Icon size={20} className="text-primary" />
      </div>
      <h3 className="mt-4 font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm text-muted">{text}</p>
    </div>
  );
}

function AudienceCard({
  icon: Icon,
  title,
  text,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-white p-6 shadow-card">
      <Icon size={22} className="text-primary" />
      <h3 className="mt-3 text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm text-muted">{text}</p>
    </div>
  );
}

function LimitItem({
  icon: Icon,
  text,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  text: string;
}) {
  return (
    <li className="flex gap-3 rounded-xl border border-border bg-[var(--psla-surface)] p-4">
      <Icon size={18} className="mt-0.5 shrink-0 text-muted" />
      <p className="text-sm text-ink">{text}</p>
    </li>
  );
}
