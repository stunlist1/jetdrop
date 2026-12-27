#!/bin/sh
curl -s "https://jetdrop.stunlist.com/api/estimate?origin=TEB&destination=OPF&passengers=6"
curl -s -X POST https://jetdrop.stunlist.com/mcp -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
