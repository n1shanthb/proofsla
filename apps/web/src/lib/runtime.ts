/** Hosted/public deployment mode helpers. */

export type RuntimeMode = "full" | "recorded";

/** When true, the UI never calls the live mutation API. */
export function isRecordedHostMode(): boolean {
  return (
    process.env.NEXT_PUBLIC_PROOFSLA_MODE === "recorded" ||
    process.env.NEXT_PUBLIC_PROOFSLA_MODE === "hosted-recorded"
  );
}

export function runtimeMode(): RuntimeMode {
  return isRecordedHostMode() ? "recorded" : "full";
}

export function liveApiConfigured(): boolean {
  if (isRecordedHostMode()) return false;
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (!url) return true; // local default
  try {
    const u = new URL(url);
    return u.hostname === "127.0.0.1" || u.hostname === "localhost";
  } catch {
    return false;
  }
}
