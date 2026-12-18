/**
 * Read-only data source for the public recorded host.
 *
 * Serves sanitized historical public-testnet evidence bundled under /recorded.
 * It performs no network call except fetching those static JSON files, and every
 * mutation throws. Nothing here talks to Fiber, the verifier, or any local service.
 */
import { ApiError, RECORDED_MUTATION_MESSAGE } from "./errors";
import { SCENARIO_FINAL_FILES, SCENARIO_FOLDERS } from "./recorded";
import type {
  Commitment,
  FiberStatus,
  Observation,
  ReconcileResult,
  Verdict,
} from "./types";

export const SCRIPTED_RUN = "e2e-20261213T143216Z";
export const CAPTURE_RUN = "capture-20261215T061041Z";

type Label = keyof typeof SCENARIO_FOLDERS;

export type RecordedSource = {
  label: Label;
  run: string;
  kind: "scripted-e2e" | "judge-capture";
  description: string;
};

export type RecordedEvent = { kind: string; created_at: string; detail: Record<string, unknown> };

type Entry = {
  commitment: Commitment;
  observations: Observation[];
  verdict: Verdict | null;
  reconcile: ReconcileResult | null;
  events: RecordedEvent[];
  source: RecordedSource;
};

export type CaptureScenario = {
  commitment: Commitment;
  observations: Observation[];
  verdict: Verdict;
  events: RecordedEvent[];
};

export type CaptureFile = {
  run: string;
  network: string;
  fiber_version: string;
  application_git_commit: string;
  note: string;
  scenarios: Record<string, CaptureScenario>;
};

async function getJson<T>(run: string, file: string): Promise<T> {
  const res = await fetch(`/recorded/${run}/${file}`, { cache: "force-cache" });
  if (!res.ok) throw new ApiError(res.status, `Recorded artifact missing: ${run}/${file}`);
  return (await res.json()) as T;
}

async function optionalJson<T>(run: string, file: string): Promise<T | null> {
  try {
    return await getJson<T>(run, file);
  } catch {
    return null;
  }
}

async function loadScripted(label: Label): Promise<Entry> {
  const folder = SCENARIO_FOLDERS[label];
  const commitment = await getJson<Commitment>(SCRIPTED_RUN, `${folder}/${SCENARIO_FINAL_FILES[label]}`);
  const pubkeys = (await optionalJson<Record<string, string>>(SCRIPTED_RUN, "00-probe-pubkeys.json")) ?? {};
  const raw =
    (await optionalJson<{ probe: string; status: number; body?: string }[]>(
      SCRIPTED_RUN,
      `${folder}/04-observations.json`,
    )) ?? [];
  const observations: Observation[] = raw.map((o, index) => {
    let observationId = `${commitment.id}-obs-${index + 1}`;
    try {
      const parsed = JSON.parse(o.body ?? "{}") as { observation_id?: string };
      if (parsed.observation_id) observationId = parsed.observation_id;
    } catch {
      /* keep derived id */
    }
    return {
      probe_id: o.probe,
      commitment_id: commitment.id,
      endpoint_id: commitment.covered_endpoint,
      // The sanitized scripted artifact keeps probe, HTTP status and id only.
      observed_at: "",
      response_status: o.status,
      latency_ms: -1,
      observation_id: observationId,
      signature_hex: "",
      public_key_hex: pubkeys[o.probe] ?? "",
    };
  });
  const verdict = await optionalJson<Verdict>(SCRIPTED_RUN, `${folder}/05-verdict.json`);
  const reconcile =
    label === "D" ? await optionalJson<ReconcileResult>(SCRIPTED_RUN, `${folder}/08-reconcile.json`) : null;
  return {
    commitment,
    observations,
    verdict,
    reconcile,
    events: [],
    source: {
      label,
      run: SCRIPTED_RUN,
      kind: "scripted-e2e",
      description: "Scripted testnet run, 13 Dec 2026 (sanitized artifacts)",
    },
  };
}

let cache: Promise<Entry[]> | null = null;

function loadAll(): Promise<Entry[]> {
  if (!cache) {
    cache = (async () => {
      const labels = Object.keys(SCENARIO_FOLDERS) as Label[];
      const scripted = await Promise.all(labels.map(loadScripted));
      const capture = await optionalJson<CaptureFile>(CAPTURE_RUN, "scenarios.json");
      const captured: Entry[] = capture
        ? labels
            .filter((label) => capture.scenarios[label])
            .map((label) => {
              const s = capture.scenarios[label];
              const reconciled = s.events.find((e) => e.kind === "reconciled");
              const reconcile: ReconcileResult | null = reconciled
                ? {
                    commitment_id: s.commitment.id,
                    commercial_status: s.commitment.commercial_status,
                    evidence_verdict: s.commitment.evidence_verdict,
                    fiber_status: s.commitment.fiber_status,
                    invoice_status: String(
                      (reconciled.detail.invoice as { status?: string } | undefined)?.status ?? "",
                    ) || null,
                    payment_status: String(
                      (reconciled.detail.payment as { status?: string } | undefined)?.status ?? "",
                    ) || null,
                    second_payment_created: reconciled.detail.second_payment_created === true,
                    detail: reconciled.detail,
                  }
                : null;
              return {
                commitment: s.commitment,
                observations: s.observations,
                verdict: s.verdict,
                reconcile,
                events: s.events,
                source: {
                  label,
                  run: CAPTURE_RUN,
                  kind: "judge-capture" as const,
                  description: "Live judge-demo capture, 15 Dec 2026 (signed observations)",
                },
              };
            })
        : [];
      return [...captured, ...scripted].sort((a, b) =>
        b.commitment.created_at.localeCompare(a.commitment.created_at),
      );
    })().catch((error) => {
      cache = null;
      throw error;
    });
  }
  return cache;
}

async function find(id: string): Promise<Entry> {
  const hit = (await loadAll()).find((e) => e.commitment.id === id);
  if (!hit) throw new ApiError(404, "Commitment not found in the recorded evidence set");
  return hit;
}

function blocked(): never {
  throw new ApiError(403, RECORDED_MUTATION_MESSAGE);
}

/** Where a recorded commitment came from — used for labels in the UI. */
export async function recordedSource(id: string): Promise<RecordedSource | null> {
  try {
    return (await find(id)).source;
  } catch {
    return null;
  }
}

/** Stored lifecycle events for a recorded commitment (empty when the artifact kept none). */
export async function recordedEvents(id: string): Promise<RecordedEvent[]> {
  try {
    return (await find(id)).events;
  } catch {
    return [];
  }
}

/** Whether a stored reconciliation result exists for this commitment. */
export async function hasRecordedReconcile(id: string): Promise<boolean> {
  try {
    return (await find(id)).reconcile !== null;
  } catch {
    return false;
  }
}

/** The 15 Dec judge-demo capture, used verbatim by the guided replay. */
export async function loadCapture(): Promise<CaptureFile> {
  return getJson<CaptureFile>(CAPTURE_RUN, "scenarios.json");
}

export const recordedApi = {
  baseUrl: "recorded evidence (no live API)",
  health: async () => ({ ok: true, network: "testnet", mainnet_enabled: false }),
  fiberStatus: async (): Promise<FiberStatus> => {
    const status = await optionalJson<FiberStatus>(SCRIPTED_RUN, "00-fiber-status.json");
    if (!status) throw new ApiError(404, "Recorded Fiber status snapshot missing");
    return status;
  },
  listCommitments: async (): Promise<Commitment[]> => (await loadAll()).map((e) => e.commitment),
  getCommitment: async (id: string): Promise<Commitment> => (await find(id)).commitment,
  listObservations: async (id: string): Promise<Observation[]> => (await find(id)).observations,
  // Read-only replays of stored results. No Fiber call and no policy run happens.
  refresh: async (id: string): Promise<Commitment> => (await find(id)).commitment,
  evaluate: async (id: string): Promise<Verdict> => {
    const entry = await find(id);
    return (
      entry.verdict ?? {
        commitment_id: id,
        verdict: entry.commitment.evidence_verdict,
        reasons: [],
        observation_ids: entry.observations.map((o) => o.observation_id),
      }
    );
  },
  reconcile: async (id: string): Promise<ReconcileResult> => {
    const entry = await find(id);
    if (!entry.reconcile) {
      throw new ApiError(404, "No recorded reconciliation exists for this commitment.");
    }
    return entry.reconcile;
  },
  createCommitment: async (): Promise<never> => blocked(),
  fund: async (): Promise<never> => blocked(),
  activate: async (): Promise<never> => blocked(),
  settle: async (): Promise<never> => blocked(),
  cancel: async (): Promise<never> => blocked(),
  setDemoMode: async (): Promise<never> => blocked(),
  runProbes: async (): Promise<never> => blocked(),
};
