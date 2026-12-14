#!/usr/bin/env bash
# runapp.sh <buildweb-dir> <port> <plan.json> <outdir>
B="$1"; P="$2"; PLAN="$3"; OUT="$4"
mkdir -p "$OUT"
cd "$B" && (python3 -m http.server "$P" >/tmp/srv-$P.log 2>&1 &)
sleep 2
cd /home/sandbox
VIEW_W=440 VIEW_H=956 timeout 110 node drive.js "http://127.0.0.1:$P" "$OUT" "$PLAN" 2>&1 | grep -E "captured|clicked|MISS|FAIL" | sed "s|$OUT/||"
pkill -f "http.server $P" >/dev/null 2>&1
