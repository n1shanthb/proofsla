# Cancel any Open/Received hold invoices on buyer to free vendor capacity for demos.
$ErrorActionPreference = "Stop"
$Buyer = "http://127.0.0.1:8237/"
# We don't have list_invoices in all versions; cancel known hashes from DB via Python.
python -c @"
import asyncio, json, httpx, sqlite3
from pathlib import Path

db = Path(r'E:\proofcla\apps\api\proofsla.db')
hashes=[]
if db.exists():
    con=sqlite3.connect(db)
    hashes=[r[0] for r in con.execute('select invoice_hash from commitments where invoice_hash is not null')]
    con.close()
print('known hashes', len(hashes))

async def main():
    async with httpx.AsyncClient(timeout=30) as client:
        for h in hashes:
            r=await client.post('http://127.0.0.1:8237/', json={'id':1,'jsonrpc':'2.0','method':'get_invoice','params':[{'payment_hash':h}]})
            st=(r.json().get('result') or {}).get('status')
            print(h[:18], st)
            if st in ('Open','Received','Expired'):
                c=await client.post('http://127.0.0.1:8237/', json={'id':1,'jsonrpc':'2.0','method':'cancel_invoice','params':[{'payment_hash':h}]})
                print('  cancel', c.json())
asyncio.run(main())
"@
