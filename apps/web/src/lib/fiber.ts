import type { FiberStatus } from "./types";

export function parseShannons(value: string | undefined): number {
  if (!value) return 0;
  const v = value.trim();
  if (v.startsWith("0x")) {
    const n = parseInt(v.slice(2), 16);
    return Number.isNaN(n) ? 0 : n;
  }
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? 0 : n;
}

export function vendorChannelSummary(status: FiberStatus | null) {
  const ch = status?.vendor?.local_balances?.[0];
  return {
    channelId: ch?.channel_id ?? null,
    localBalance: parseShannons(ch?.local_balance),
    offeredTlc: parseShannons(ch?.offered_tlc_balance),
    stateName: ch?.state?.state_name ?? null,
  };
}