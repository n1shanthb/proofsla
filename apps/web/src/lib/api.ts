import type {
  CancelResult,
  Commitment,
  CommitmentCreate,
  FiberStatus,
  Observation,
  ReconcileResult,
  SettleResult,
  Verdict,
} from "./types";

import { isRecordedHostMode } from "./runtime";
import { ApiError, RECORDED_MUTATION_MESSAGE } from "./errors";
import { recordedApi } from "./recorded-api";

export { ApiError };

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

const MUTATION_PREFIXES = [
  "/commitments",
  "/observations",
  "/demo/",
];

function assertLiveMutationsAllowed(path: string, method: string) {
  if (!isRecordedHostMode()) return;
  const m = method.toUpperCase();
  if (m === "GET" || m === "HEAD") return;
  // Recorded host must never reach a financial/mutation API.
  if (MUTATION_PREFIXES.some((p) => path === p || path.startsWith(p + "/") || path.startsWith(p))) {
    throw new ApiError(403, RECORDED_MUTATION_MESSAGE);
  }
}

async function request<T>(
  path: string,
  init?: RequestInit & { signal?: AbortSignal },
): Promise<T> {
  const method = init?.method || "GET";
  assertLiveMutationsAllowed(path, method);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
      cache: "no-store",
    });
  } catch (err) {
    throw new ApiError(0, err instanceof Error ? err.message : "Backend unavailable");
  }
  if (!res.ok) {
    const text = await res.text();
    let detail = text;
    try {
      const j = JSON.parse(text);
      detail = j.detail || text;
    } catch {
      /* keep text */
    }
    throw new ApiError(res.status, typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

const liveApi = {
  baseUrl: API_BASE,
  health: () => request<{ ok: boolean; network: string; mainnet_enabled: boolean }>("/health"),
  fiberStatus: () => request<FiberStatus>("/fiber/status"),
  listCommitments: () => request<Commitment[]>("/commitments"),
  getCommitment: (id: string) => request<Commitment>(`/commitments/${id}`),
  createCommitment: (body: CommitmentCreate) =>
    request<Commitment>("/commitments", { method: "POST", body: JSON.stringify(body) }),
  fund: (id: string) => request<Commitment>(`/commitments/${id}/fund`, { method: "POST" }),
  activate: (id: string) => request<Commitment>(`/commitments/${id}/activate`, { method: "POST" }),
  refresh: (id: string) => request<Commitment>(`/commitments/${id}/refresh`, { method: "POST" }),
  reconcile: (id: string) =>
    request<ReconcileResult>(`/commitments/${id}/reconcile`, { method: "POST" }),
  evaluate: (id: string) => request<Verdict>(`/commitments/${id}/evaluate`, { method: "POST" }),
  listObservations: (id: string) => request<Observation[]>(`/commitments/${id}/observations`),
  settle: (id: string) => request<SettleResult>(`/commitments/${id}/settle`, { method: "POST" }),
  cancel: (id: string) => request<CancelResult>(`/commitments/${id}/cancel`, { method: "POST" }),
  setDemoMode: async (mode: string) => {
    const demo = process.env.NEXT_PUBLIC_DEMO_URL || "http://127.0.0.1:8100";
    const res = await fetch(`${demo}/admin/mode/${mode}`, { method: "POST" });
    if (!res.ok) throw new ApiError(res.status, await res.text());
    return res.json();
  },
  runProbes: (commitmentId: string, mode: "outage" | "healthy" | "conflict") =>
    request<{ commitment_id: string; mode: string; observations: unknown[] }>("/demo/run-probes", {
      method: "POST",
      body: JSON.stringify({ commitment_id: commitmentId, mode }),
    }),
};

/** Public recorded hosting serves bundled sanitized evidence only; it never reaches the live API. */
export const api: typeof liveApi = isRecordedHostMode()
  ? (recordedApi as unknown as typeof liveApi)
  : liveApi;
