#!/bin/sh
# Run ONE Playwright spec with one worker against the already-running preview server, save its report.
#   sh scripts/test-one.sh <spec-name> [grep]      e.g.  sh scripts/test-one.sh forms "FORM-4"
# Reports land in .internal/evidence/test-runs/<spec>.txt, so an interrupted session keeps what completed.
spec="$1"; grep="$2"
out=".internal/evidence/test-runs/$spec${grep:+-$(echo "$grep" | tr -c 'A-Za-z0-9' '_')}.txt"
free_mb() { powershell -NoProfile -Command "[int]((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1KB)" 2>/dev/null; }
echo "free memory before: $(free_mb) MB" > "$out"
BASE_URL="${BASE_URL:-http://localhost:5055}" PW_WORKERS=1 npx playwright test "tests/e2e/$spec.spec.ts" --workers=1 --reporter=list ${grep:+--grep "$grep"} >> "$out" 2>&1
code=$?
echo "exit=$code; free memory after: $(free_mb) MB" >> "$out"
tail -4 "$out"
exit $code
