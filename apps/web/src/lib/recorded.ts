export const RECORDED_RUNS = ["e2e-20261213T143216Z", "e2e-20261213T142939Z"] as const;

export const DEFAULT_RECORDED_RUN = RECORDED_RUNS[0];

export const SCENARIO_FOLDERS = {
  A: "A-breach-settle",
  B: "B-healthy-cancel",
  C: "C-conflict-no-pay",
  D: "D-replay-reconcile",
} as const;

export async function fetchRecordedJson<T>(run: string, file: string): Promise<T> {
  const res = await fetch(`/api/recorded/${run}/${file}`, { cache: "no-store" });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<T>;
}