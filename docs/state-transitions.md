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
