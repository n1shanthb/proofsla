from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(".")
SKIP = {"node_modules", ".git", ".next", "evidence", "__pycache__", "fiber-data", "fiber-win", "dist"}
PATTERNS = [
    r"BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY",
    r"preimage\s*=\s*['\"][0-9a-fA-F]{64}",
    r"sk_[a-zA-Z0-9]{20,}",
    r"PRIVATE_KEY\s*=\s*[^\s#]+",
    r"payment_preimage['\"]?\s*[:=]\s*['\"][0-9a-fA-F]{32,}",
]


def main() -> None:
    findings = []
    for p in ROOT.rglob("*"):
        if any(s in p.parts for s in SKIP):
            continue
        if p.suffix.lower() not in {
            ".py",
            ".ts",
            ".tsx",
            ".js",
            ".json",
            ".md",
            ".env",
            ".toml",
            ".yml",
            ".yaml",
            ".ps1",
            ".sh",
            ".txt",
            ".example",
        }:
            continue
        try:
            text = p.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            continue
        for pat in PATTERNS:
            if re.search(pat, text):
                findings.append({"file": str(p).replace("\\", "/"), "pattern": pat})

    gi = (ROOT / ".gitignore").read_text(encoding="utf-8", errors="ignore")
    out = {
        "secret_pattern_hits": len(findings),
        "findings": findings[:50],
        "gitignore_has_env": ".env" in gi,
        "gitignore_mentions_db": any(x in gi for x in ["*.db", "sqlite", "data/"]),
    }
    Path("evidence/audit-20261214").mkdir(parents=True, exist_ok=True)
    Path("evidence/audit-20261214/security-scan.json").write_text(
        json.dumps(out, indent=2), encoding="utf-8"
    )
    print(json.dumps({"hits": len(findings), "files": [f["file"] for f in findings[:20]]}, indent=2))


if __name__ == "__main__":
    main()
