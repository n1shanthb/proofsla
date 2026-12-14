# Mutation API isolation verification (P0-3)

## Threat model (public visitor)

A public visitor of the **recorded host** must not be able to:

1. Create funded commitments against our Fiber nodes  
2. Trigger settlements / cancels  
3. Change demo endpoint state  
4. Reach Fiber RPC  
5. Retrieve preimages or probe signing keys  

## Controls

| Layer | Control |
|---|---|
| Network | FastAPI + Fiber RPC bound to localhost in the demo environment; **not** published with the Vercel host |
| CORS | API allows only `http://127.0.0.1:3000` and `http://localhost:3000` |
| Frontend env | `NEXT_PUBLIC_PROOFSLA_MODE=recorded` — no live API URL required |
| Client guard | `apps/web/src/lib/api.ts` throws on non-GET commitment/demo/observation calls in recorded mode |
| UI | LIVE demo controls disabled + banner |
| Assets | `public/recorded/**` JSON only; `secrets/` gitignored |

## Verification checklist

```powershell
# 1) Recorded build has no requirement on :8000 for /demo recorded load
$env:NEXT_PUBLIC_PROOFSLA_MODE='recorded'
cd apps/web; npm run build; npx next start -p 3000
# Stop API intentionally; recorded A–D on /demo must still load.

# 2) Client mutation guard (browser console or unit)
# Attempting api.fund(id) in recorded mode → ApiError 403 message

# 3) Confirm bundle does not embed secrets
# Search .next/static for known secret path prefixes — must be absent
```

Hiding buttons alone is **insufficient**; the client guard + absence of a public mutation API are mandatory.
