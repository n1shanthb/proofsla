export const RECORDED_RUNS = ["e2e-20261213T143216Z", "e2e-20261213T142939Z"] as const;

export const DEFAULT_RECORDED_RUN = RECORDED_RUNS[0];

export const SCENARIO_FOLDERS = {
  A: "A-breach-settle",
  B: "B-healthy-cancel",
  C: "C-conflict-no-pay",
  D: "D-replay-reconcile",
} as const;

/** Final artifact filename differs for replay scenario D (extra reconcile steps). */
export const SCENARIO_FINAL_FILES: Record<keyof typeof SCENARIO_FOLDERS, string> = {
  A: "07-final.json",
  B: "07-final.json",
  C: "07-final.json",
  D: "09-final.json",
};

export async function fetchRecordedJson<T>(run: string, file: string): Promise<T> {
  // Static, sanitized artifacts under public/recorded work on any host (Vercel serves them from the CDN).
  const res = await fetch(`/recorded/${run}/${file}`, { cache: "no-store" });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<T>;
}