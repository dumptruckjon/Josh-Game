#!/bin/bash
# Waits for one of GitHub's runs of a commit to end, and prints every job's result and every red test.
#   tools/watch-run.sh rehearsal [sha]   the practice run (push the commit to the `rehearse` branch first)
#   tools/watch-run.sh deploy [sha]      the real one (a push to main)
# Each takes over an hour, so start it in the background with the longest time limit there is.
# With no sha it is the commit you are on. LOGS=<dir> keeps the logs (else a temporary folder).
# It never pushes anything. --check only says what it would watch.
R=repos/dumptruckjon/josh-game/actions; W=$1; SHA=$(git rev-parse "${2:-HEAD}" 2>/dev/null)
case "$W" in rehearsal) F=rehearsal.yml;; deploy) F=deploy.yml;; *) sed -n '2,8p' "$0"; exit 2;; esac
[ "$3" = --check ] && { echo "would watch $F for $SHA"; exit 0; }
D=${LOGS:-$(mktemp -d)}; mkdir -p "$D"
while :; do
  read -r ID ST <<< "$(gh api "$R/workflows/$F/runs?head_sha=$SHA&per_page=1" --jq '.workflow_runs[0] | "\(.id) \(.status)"' 2>/dev/null)"
  [ "$ST" = completed ] && break
  case "$ID" in ""|null|*[!0-9]*) ;; *) # a red job of the real run is worth hearing about at once
    [ "$W" = deploy ] && [ -n "$(gh api "$R/runs/$ID/jobs" --jq '.jobs[] | select(.conclusion=="failure") | .name' 2>/dev/null)" ] && break;; esac
  sleep 45
done
gh api "$R/runs/$ID/jobs" --jq '.jobs[]|[.id,(.name|gsub(" ";"-")),(.conclusion // .status),.started_at,(.completed_at // "-")]|@tsv' | while read -r J N C A B; do
  echo "== $N $C $A -> $B"
  if [ "$W" = rehearsal ] || [ "$C" = failure ]; then
    for i in 1 2 3 4; do gh api "$R/jobs/$J/logs" > "$D/$ID-$N.log" 2>/dev/null && [ -s "$D/$ID-$N.log" ] && break; sleep 15; done
    grep -aE "Z not ok |Z REHEARSAL .*tests," "$D/$ID-$N.log" | sed -E 's/^[0-9TZ:.-]+ //' | sort -u | cut -c1-260
  fi
done
echo "run $ID, logs in $D (node tools/ci-triage.js <log> says what a red is)"
