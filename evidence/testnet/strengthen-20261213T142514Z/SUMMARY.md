# Fiber strengthen evidence

- Runtime: Fiber v0.10.1 Windows native
- Network: public CKB testnet
- Dir: E:\proofcla\evidence\testnet\strengthen-20261213T142514Z

## Capacity reuse
- Baseline local=0x94a39af00 offered=0x0
- While cancel-hold offered=0x5f5e100
- After cancel offered=0x0
- Reuse send_payment succeeded: yes
- Reuse settled Paid: Paid
- After reuse paid local=0x94443ce00

## Lost-ack / duplicates
- Reconciled invoice status: Paid
- Reconciled payment status: Success
- Protocol duplicate settle: see 19-protocol-duplicate-settle.json
- Application second send_payment: false (20-app-idempotency-no-second-payment.json)

CAPACITY_REUSE=PASS
