import { ExternalLink } from "lucide-react";
import { nervosExplorerTx, parseOutPoint } from "@/lib/explorer";
import { shortId } from "@/lib/utils";

/** On-chain channel funding out point, linked to the CKB testnet explorer. */
export function FundingTxLink({ fundingRef, className }: { fundingRef: string | null | undefined; className?: string }) {
  const op = parseOutPoint(fundingRef);
  const url = nervosExplorerTx(fundingRef);
  if (!op || !url) {
    return <p className={className ?? "text-sm text-muted"}>No on-chain funding reference on record</p>;
  }
  return (
    <p className={className ?? "text-sm"}>
      <span className="text-muted">Channel funding tx </span>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="funding-explorer-link"
        className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-primary hover:underline"
      >
        {shortId(op.txHash, 8)}
        <ExternalLink size={12} />
      </a>
      <span className="text-muted"> · output #{op.index} · CKB testnet explorer</span>
    </p>
  );
}
