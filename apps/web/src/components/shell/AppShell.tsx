"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  LayoutDashboard,
  Layers,
  Play,
  Scan,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useRole } from "@/lib/role";

const nav = [
  { href: "/app", label: "Overview", icon: LayoutDashboard },
  { href: "/app/commitments", label: "Commitments", icon: Layers },
  { href: "/app/verification", label: "Verification", icon: Scan },
  { href: "/app/settlements", label: "Settlements", icon: ArrowLeftRight },
  { href: "/demo", label: "Judge demo", icon: Play },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { role, setRole } = useRole();

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <aside className="psla-sidebar fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col px-[18px] py-[26px] text-white md:flex">
        <Link href="/" className="px-1">
          <Image src="/brand/wordmark-white.svg" alt="ProofSLA" width={176} height={36} priority />
        </Link>
        <p className="mb-8 mt-3 px-2 text-sm text-[#d9d5f9]">
          Performance promises,
          <br />
          backed by money.
        </p>
        <nav className="flex flex-1 flex-col gap-1">
          {nav.map((item) => {
            const active =
              item.href === "/app"
                ? pathname === "/app"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-[9px] px-[15px] py-3 font-medium text-[#e7e4ff] hover:bg-white/10",
                  active && "bg-gradient-to-r from-[#7970ef] to-[#9638e9] shadow-[inset_0_0_0_1px_#ffffff35]",
                )}
              >
                <Icon size={19} strokeWidth={1.7} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-xl border border-white/20 bg-white/10 p-3.5 text-sm">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            CKB Testnet
          </div>
          <small className="mt-1 block text-[#d9d5f9]">Fiber v0.10.1 · public research</small>
        </div>
      </aside>

      <div className="md:ml-[248px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-border bg-white/70 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-2 rounded-lg bg-primary-soft/60 p-1">
            <button
              type="button"
              onClick={() => setRole("vendor")}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-semibold",
                role === "vendor" ? "bg-white text-primary shadow-sm" : "text-muted",
              )}
            >
              Vendor
            </button>
            <button
              type="button"
              onClick={() => setRole("buyer")}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-semibold",
                role === "buyer" ? "bg-white text-primary shadow-sm" : "text-muted",
              )}
            >
              Buyer
            </button>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden rounded-md bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary sm:inline">
              Demo identities
            </span>
            <span className="font-semibold text-ink">Inference Co.</span>
            <ShieldCheck className="text-primary" size={18} />
          </div>
        </header>

        <div className="flex gap-2 overflow-x-auto border-b border-border bg-white px-3 py-2 md:hidden">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-muted",
                pathname.startsWith(item.href) && "bg-primary-soft text-primary",
              )}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <main className="min-h-[calc(100vh-72px)] bg-[radial-gradient(ellipse_at_80%_0,#e8e4ff_0,transparent_48%),#f5f4fc]">
          <div className="mx-auto max-w-[1500px] p-4 md:p-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
