"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { FiberStatus } from "@/lib/types";
import { vendorChannelSummary } from "@/lib/fiber";
import { formatCkb } from "@/lib/utils";
import { isRecordedHostMode } from "@/lib/runtime";
import { Card, Eyebrow } from "@/components/ui/Card";
import { CopyIdentifier } from "@/components/ui/CopyIdentifier";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function SettingsPage() {
  const [health, setHealth] = useState<{ ok: boolean; network: string; mainnet_enabled: boolean } | null>(null);
  const [fiber, setFiber] = useState<FiberStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const h = await api.health();
      setHealth(h);
      try {
        setFiber(await api.fiberStatus());
      } catch (fiberErr) {
        setFiber(null);
        setError(
          fiberErr instanceof ApiError
            ? `Fiber status unavailable: ${fiberErr.body}`
            : "Fiber status unavailable",
        );
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.body : "Backend unavailable");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const channel = vendorChannelSummary(fiber);
  const recorded = isRecordedHostMode();

  if (!health && !error) return <LoadingSkeleton label="Loading settings…" />;
  if (error && !health) return <ErrorState title="Settings unavailable" message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Environment, connectivity, and demonstration identity limits."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <Eyebrow>Environment</Eyebrow>
          <div className="mt-3 psla-detail-grid">
            <div>
              <span>Network</span>
              <strong>{health?.network ?? "—"}</strong>
            </div>
            <div>
              <span>Mainnet</span>
              <strong>
                <StatusBadge tone={health?.mainnet_enabled ? "bad" : "good"}>
                  {health?.mainnet_enabled ? "Enabled" : "Disabled"}
                </StatusBadge>
              </strong>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">No mainnet toggle in this prototype — testnet only.</p>
        </Card>

        <Card>
          <Eyebrow>API connectivity</Eyebrow>
          <div className="mt-3 psla-detail-grid">
            <div>
              <span>Status</span>
              <strong>
                <StatusBadge tone={health?.ok ? "good" : "bad"}>
                  {recorded ? "Recorded host · no live API" : health?.ok ? "OK" : "Down"}
                </StatusBadge>
              </strong>
            </div>
            <div>
              <span>Base URL</span>
              <strong className="font-mono text-xs">{api.baseUrl}</strong>
            </div>
          </div>
          {error ? (
            <div className="mt-3">
              <ErrorState title="Refresh issue" message={error} onRetry={load} />
            </div>
          ) : null}
        </Card>

        <Card>
          <Eyebrow>{recorded ? "Fiber node status (recorded snapshot, 13 Dec 2026)" : "Fiber node status"}</Eyebrow>
          <div className="mt-3 space-y-3">
            {fiber?.vendor?.pubkey ? (
              <CopyIdentifier label="Vendor pubkey" value={fiber.vendor.pubkey} full />
            ) : (
              <p className="text-sm text-muted">Vendor pubkey unavailable</p>
            )}
            {fiber?.buyer?.pubkey ? (
              <CopyIdentifier label="Buyer pubkey" value={fiber.buyer.pubkey} full />
            ) : (
              <p className="text-sm text-muted">Buyer pubkey unavailable</p>
            )}
            <div className="psla-detail-grid">
              <div>
                <span>Vendor version</span>
                <strong>{fiber?.vendor?.version ? `v${fiber.vendor.version}` : "—"}</strong>
              </div>
              <div>
                <span>Buyer version</span>
                <strong>{fiber?.buyer?.version ? `v${fiber.buyer.version}` : "—"}</strong>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <Eyebrow>{recorded ? "Channel capacity (recorded snapshot, 13 Dec 2026)" : "Channel capacity"}</Eyebrow>
          <div className="mt-3 psla-detail-grid">
            <div>
              <span>Local balance</span>
              <strong>{formatCkb(channel.localBalance)}</strong>
            </div>
            <div>
              <span>Offered TLC</span>
              <strong>{formatCkb(channel.offeredTlc)}</strong>
            </div>
            <div>
              <span>Channel state</span>
              <strong>{channel.stateName ?? "—"}</strong>
            </div>
            <div>
              <span>Channel id</span>
              <strong className="font-mono text-xs">{channel.channelId ?? "—"}</strong>
            </div>
          </div>
        </Card>

        <Card>
          <Eyebrow>Demonstration identities</Eyebrow>
          <p className="mt-2 text-sm text-muted">
            Vendor / Buyer switcher is a <strong className="text-ink">demo identity</strong> label only — not production
            authentication.
          </p>
          <div className="mt-3 psla-detail-grid">
            <div>
              <span>Vendor label</span>
              <strong>vendor-demo / Inference Co.</strong>
            </div>
            <div>
              <span>Buyer label</span>
              <strong>buyer-demo</strong>
            </div>
          </div>
        </Card>

        <Card>
          <Eyebrow>Application version</Eyebrow>
          <div className="mt-3 psla-detail-grid">
            <div>
              <span>Product</span>
              <strong>ProofSLA Phase 3.1 UI</strong>
            </div>
            <div>
              <span>Theme</span>
              <strong>Gradient Tech</strong>
            </div>
            <div>
              <span>Web</span>
              <strong>Next.js 15 · apps/web</strong>
            </div>
            <div>
              <span>Fiber target</span>
              <strong>v0.10.1 testnet</strong>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
