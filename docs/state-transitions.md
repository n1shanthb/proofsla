# Commitment state transitions

```
                    create
                      │
                      ▼
                   DRAFT ──────── fiber_status=NONE/OPEN
                      │
                 fund + Received
                 readback only
                      │
                      ▼
                   FUNDED ─────── fiber_status=RECEIVED
                      │
                   activate
                      │
                      ▼
                   ACTIVE ─────── fiber_status=RECEIVED
                 /    │    \
          HEALTHY   UNKNOWN   BREACHED
             │        │          │
          cancel   UNRESOLVED   settle
             │     (reconcile)    │
             ▼        │           ▼
        CANCELLED ◄───┘       SETTLED
     fiber=Cancelled           fiber=Paid

Deadline exceeded → EXPIRED (no settle)
Lost ack / Open after send → UNRESOLVED (reconcile; never second payment)
```

Evidence verdict is independent and does not by itself change Fiber state.

**UNKNOWN** never authorizes settle and is not treated as successful SLA fulfillment. Healthy cancel requires HEALTHY. After `decision_deadline`, unresolved holds may use `cleanup-expired-hold` (expiry cleanup ≠ healthy success). See `docs/JUDGE_FAQ.md` §4.
