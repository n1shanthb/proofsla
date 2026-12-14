import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";

/**
 * Serve sanitized recorded testnet JSON only.
 * Prefer bundled public/recorded (Vercel-safe). Fall back to repo evidence/testnet for local monorepo.
 */
function candidateRoots(): string[] {
  return [
    path.resolve(process.cwd(), "public", "recorded"),
    path.resolve(process.cwd(), "..", "..", "evidence", "testnet"),
  ];
}

function safeResolve(root: string, segments: string[]): string | null {
  if (segments.some((s) => s === ".." || s.includes("\0") || s.includes(".."))) return null;
  const joined = path.join(root, ...segments);
  const normalized = path.normalize(joined);
  if (!normalized.startsWith(path.normalize(root))) return null;
  return normalized;
}

export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await context.params;
  if (!segments?.length) {
    return NextResponse.json({ detail: "missing path" }, { status: 400 });
  }
  if (!segments[segments.length - 1].endsWith(".json")) {
    return NextResponse.json({ detail: "only json allowed" }, { status: 400 });
  }

  for (const root of candidateRoots()) {
    const target = safeResolve(root, segments);
    if (!target) continue;
    try {
      const raw = await fs.readFile(target, "utf8");
      const data = JSON.parse(raw);
      return NextResponse.json(data, {
        headers: {
          "Cache-Control": "public, max-age=60",
          "X-ProofSLA-Evidence": "recorded-sanitized",
        },
      });
    } catch {
      continue;
    }
  }
  return NextResponse.json({ detail: "not found" }, { status: 404 });
}
