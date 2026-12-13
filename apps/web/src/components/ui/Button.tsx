"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "psla-gradient text-white shadow-sm hover:opacity-95",
  secondary: "bg-white text-primary border border-border hover:bg-primary-soft/40",
  ghost: "bg-transparent text-muted hover:bg-primary-soft/50",
  danger: "bg-danger-bg text-danger border border-danger/20 hover:bg-danger/10",
};

export function Button({
  children,
  className,
  variant = "primary",
  href,
  disabled,
  type = "button",
  onClick,
  ...rest
}: {
  children: React.ReactNode;
  className?: string;
  variant?: Variant;
  href?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  onClick?: () => void;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = cn(
    "inline-flex items-center justify-center gap-2 rounded-control px-[17px] py-[11px] text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-45",
    variants[variant],
    className,
  );
  if (href && !disabled) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} className={cls} disabled={disabled} onClick={onClick} {...rest}>
      {children}
    </button>
  );
}
