const EXPLORER = "https://pudge.explorer.nervos.org";

export type OutPoint = { txHash: string; index: number };

/**
 * Parse a funding reference into a CKB out point.
 *
 * Fiber reports channel funding as a 36-byte out point: the 32-byte transaction
 * hash followed by a 4-byte little-endian output index (`0x<64 hex><8 hex>`).
 * A `<tx hash>:<index>` form and a bare 32-byte hash are accepted too.
 */
export function parseOutPoint(ref: string | null | undefined): OutPoint | null {
  if (!ref) return null;
  const trimmed = ref.trim();
  const [head, tail] = trimmed.split(":");
  const hex = head.toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]+$/.test(hex)) return null;
  if (hex.length === 72) {
    const le = hex.slice(64);
    const index = parseInt(le.match(/../g)!.reverse().join(""), 16);
    return { txHash: `0x${hex.slice(0, 64)}`, index };
  }
  if (hex.length === 64) {
    const index = tail !== undefined ? Number.parseInt(tail, 10) : 0;
    return { txHash: `0x${hex}`, index: Number.isNaN(index) ? 0 : index };
  }
  return null;
}

export function nervosExplorerTx(ref: string | null | undefined): string | null {
  const op = parseOutPoint(ref);
  return op ? `${EXPLORER}/transaction/${op.txHash}` : null;
}
