"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "./Button";
import { shortId } from "@/lib/utils";

export function CopyIdentifier({
  value,
  label,
  full = false,
}: {
  value?: string | null;
  label?: string;
  full?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-muted">—</span>;
  return (
    <div className="flex items-start gap-2">
      <code className="break-all rounded-control bg-[#f4f2fc] px-2 py-1 text-xs text-ink">
        {full ? value : shortId(value, 10)}
      </code>
      <Button
        variant="ghost"
        className="!px-2 !py-1"
        aria-label={label || "Copy"}
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </Button>
    </div>
  );
}
