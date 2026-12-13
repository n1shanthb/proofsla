export function nervosExplorerTx(ref: string | null | undefined): string | null {
  if (!ref) return null;
  const hash = ref.split(":")[0]?.trim();
  if (!hash) return null;
  return `https://pudge.explorer.nervos.org/transaction/${hash}`;
}