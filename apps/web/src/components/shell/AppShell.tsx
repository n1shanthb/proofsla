"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  LayoutDashboard,
  Layers,
  Menu,
  Play,
  Scan,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { isNavActive } from "@/lib/nav";
import { useRole } from "@/lib/role";
import { isRecordedHostMode } from "@/lib/runtime";

const nav = [
  { href: "/app", label: "Overview", icon: LayoutDashboard },
  { href: "/app/commitments", label: "Commitments", icon: Layers },
  { href: "/app/verification", label: "Verification", icon: Scan },
  { href: "/app/settlements", label: "Settlements", icon: ArrowLeftRight },
  { href: "/demo", label: "Guided demo", icon: Play },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { role, setRole } = useRole();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink">
      {/* Desktop / tablet sidebar — keep branded rail through ~1024px+; compact icons 768–1023 */}
      <aside
        className={cn(
          "psla-sidebar fixed inset-y-0 left-0 z-40 hidden flex-col text-white",
          "md:flex md:w-[72px] md:px-2 md:py-5",
          "lg:w-[248px] lg:px-[18px] lg:py-[26px]",
        )}
      >
        <SidebarBrand compactClass="md:hidden lg:block" />
        <div className="mb-6 mt-2 hidden justify-center md:flex lg:hidden">
          <Link href="/">
            <Image src="/brand/logo.svg" alt="ProofSLA" width={36} height={36} />
          </Link>
        </div>
        <p className="mb-8 mt-3 hidden px-2 text-sm text-[#d9d5f9] lg:block">
          Performance promises,
          <br />
          backed by money.
        </p>
        <nav className="flex flex-1 flex-col gap-1">
          {nav.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} compact />
          ))}
        </nav>
        <NetworkPanel className="mt-auto hidden lg:block" />
        <div className="mt-auto flex justify-center lg:hidden">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" title="CKB Testnet" />
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-[#17143b]/50"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="psla-sidebar absolute inset-y-0 left-0 flex w-[248px] flex-col px-[18px] py-[26px] text-white shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <SidebarBrand />
              <button
                type="button"
                className="rounded-lg p-2 text-white/80 hover:bg-white/10"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>
            <p className="mb-6 mt-2 px-2 text-sm text-[#d9d5f9]">
              Performance promises,
              <br />
              backed by money.
            </p>
            <nav className="flex flex-1 flex-col gap-1">
              {nav.map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              ))}
            </nav>
            <NetworkPanel className="mt-auto" />
          </aside>
        </div>
      ) : null}

      <div className="md:ml-[72px] lg:ml-[248px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-border bg-[#ffffffba] px-4 backdrop-blur-[10px] md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg border border-border bg-white p-2 text-ink md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <div className="flex items-center gap-1 rounded-lg bg-primary-soft/70 p-1">
              <button
                type="button"
                onClick={() => setRole("vendor")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-semibold transition",
                  role === "vendor" ? "bg-white text-primary shadow-sm" : "text-muted hover:text-ink",
                )}
              >
                Vendor
              </button>
              <button
                type="button"
                onClick={() => setRole("buyer")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-semibold transition",
                  role === "buyer" ? "bg-white text-primary shadow-sm" : "text-muted hover:text-ink",
                )}
              >
                Buyer
              </button>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden rounded-md bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary sm:inline">
              Demo identities
            </span>
            <span className="font-semibold text-ink">Inference Co.</span>
            <ShieldCheck className="text-primary" size={18} />
          </div>
        </header>

        <main className="min-h-[calc(100vh-72px)] bg-[radial-gradient(ellipse_at_80%_0,#e8e4ff_0,transparent_48%),#f5f4fc]">
          {isRecordedHostMode() ? (
            <div
              role="note"
              className="border-b border-[#ddd6fe] bg-[#f1edff] px-4 py-2 text-xs text-[#3b2a8c] md:px-8"
              data-testid="recorded-banner"
            >
              <strong>Recorded testnet replay.</strong> Real CKB testnet runs from 13 and 15 Dec 2026 (Fiber v0.10.1),
              replayed read-only. This site cannot create, fund, settle or cancel a payment. Vendor / Buyer are demo
              labels, not logins.
            </div>
          ) : null}
          <div className="mx-auto max-w-[1500px] p-4 md:p-8">{children}</div>
        </main>
      </div>
    </div>
  );
}

function SidebarBrand({ compactClass }: { compactClass?: string }) {
  return (
    <Link href="/" className={cn("px-1", compactClass)}>
      <Image src="/brand/wordmark-white.svg" alt="ProofSLA" width={176} height={36} priority />
    </Link>
  );
}

function NavLink({
  item,
  pathname,
  compact,
}: {
  item: (typeof nav)[number];
  pathname: string;
  compact?: boolean;
}) {
  const active = isNavActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      title={item.label}
      className={cn(
        "flex items-center gap-3 rounded-[9px] font-medium text-[#e7e4ff] transition hover:bg-white/10",
        compact ? "justify-center px-0 py-3 lg:justify-start lg:px-[15px]" : "px-[15px] py-3",
        active && "bg-gradient-to-r from-[#7970ef] to-[#9638e9] shadow-[inset_0_0_0_1px_#ffffff35]",
      )}
    >
      <Icon size={19} strokeWidth={1.7} className="shrink-0" />
      <span className={cn(compact && "hidden lg:inline")}>{item.label}</span>
    </Link>
  );
}

function NetworkPanel({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-xl border border-white/20 bg-white/10 p-3.5 text-sm", className)}>
      <div className="flex items-center gap-2 font-medium">
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        CKB Testnet
      </div>
      <small className="mt-1 block text-[#d9d5f9]">Fiber v0.10.1 · public research</small>
    </div>
  );
}
