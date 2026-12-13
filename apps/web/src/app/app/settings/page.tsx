"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { FiberStatus } from "@/lib/types";
import { vendorChannelSummary } from "@/lib/fiber";
import { formatCkb } from "@/lib/utils";
import { Card, Eyebrow } from "@/components/ui/Card";
import { ErrorState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function SettingsPage() {
  const [health, setHealth] = useState<{ ok: boolean; network: string; mainnet_enabled: boolean } | null>(null);
  const [fiber, setFiber] = useState<FiberStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [h, f] = await Promise.all([api.health(), api.fiberStatus()]);
      setHealth(h);
      setFiber(f);
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Backend unavailable");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const channel = vendorChannelSummary(fiber);

  if (!health && !error) return <LoadingSkeleton label="Loading settings…" />;
  if (error && !health) return <ErrorState title="Settings unavailable" message={error} onRetry={load} />;

  return (
    <SettingsContent health={health} channel={channel} fiber={fiber} error={error} load={load} />
  );
}

function SettingsContent({
  health,
  channel,
  fiber,
  error,
  load,
}: {
  health: { ok: boolean; network: string; mainnet_enabled: boolean } | null;
  channel: ReturnType<typeof vendorChannelSummary>;
  fiber: FiberStatus | null;
  error: string | null;
  load: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Environment</p>
        <h1 className="text-3xl font-bold text-ink">Settings</h1>
      </div>

      <Card>
        <Eyebrow>API health</Eyebrow>
        {health ? (
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              Status: <StatusBadge tone={health.ok ? "good" : "bad"}>{health.ok ? "OK" : "Down"}</StatusBadge>
            </li>
            <li>
              Network: <strong>{health.network}</strong>
            </li>
            <li>
              Mainnet:{" "}
              <StatusBadge tone={health.mainnet_enabled ? "bad" : "good"}>
                {health.mainnet_enabled ? "Enabled" : "Disabled"}
              </StatusBadge>
            </li>
          </ul>
        ) : null}
        <p className="mt-4 text-xs text-muted">No mainnet toggle in this prototype — testnet only.</p>
      </Card>

      <Card>
        <Eyebrow>Fiber status</Eyebrow>
        <p className="mt-2 text-sm text-muted">
          Vendor pubkey: <code className="text-xs">{fiber?.vendor?.pubkey ?? "—"}</code>
        </p>
        <p className="text-sm text-muted">
          Local balance {formatCkb(channel.localBalance)} · Offered {formatCkb(channel.offeredTlc)}
        </p>
      </Card>

      <Card>
        <Eyebrow>Identity</Eyebrow>
        <p className="mt-2 text-sm text-muted">
          Vendor/Buyer role switcher in the shell is a <strong className="text-ink">demo identity</strong> label only — not
          authentication.
        </p>
      </Card>

      {error ? <ErrorState title="Refresh issue" message={error} onRetry={load} /> : null}
    </div>
  );
}