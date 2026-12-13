import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";

const EVIDENCE_ROOT = path.resolve(process.cwd(), "..", "..", "evidence", "testnet");

function safeResolve(segments: string[]): string | null {
  if (segments.some((s) => s === ".." || s.includes(".."))) return null;
  const joined = path.join(EVIDENCE_ROOT, ...segments);
  const normalized = path.normalize(joined);
  if (!normalized.startsWith(EVIDENCE_ROOT)) return null;
  return normalized;
}

export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await context.params;
  const target = safeResolve(segments);
  if (!target) {
    return NextResponse.json({ detail: "invalid path" }, { status: 400 });
  }
  if (!target.endsWith(".json")) {
    return NextResponse.json({ detail: "only json allowed" }, { status: 400 });
  }
  try {
    const raw = await fs.readFile(target, "utf8");
    const data = JSON.parse(raw);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ detail: "not found" }, { status: 404 });
  }
}