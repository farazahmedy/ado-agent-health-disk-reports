#!/usr/bin/env bash
set -euo pipefail

AGENT_NAME="${AGENT_NAME:-$(hostname)}"
WORK_DIR="${WORK_DIR:-/azp/_work}"
OUT_FILE="${OUT_FILE:-./${AGENT_NAME}-telemetry.json}"

read -r TOTAL_KB USED_KB AVAIL_KB PCT_STR <<< "$(df -k / | awk 'NR==2 {print $2, $3, $4, $5}')"
USED_PCT="${PCT_STR%\%}"
TOTAL_GB=$(awk "BEGIN {printf \"%.2f\", $TOTAL_KB/1048576}")
USED_GB=$(awk "BEGIN {printf \"%.2f\", $USED_KB/1048576}")
FREE_GB=$(awk "BEGIN {printf \"%.2f\", $AVAIL_KB/1048576}")

WORK_GB="0"
if [ -d "$WORK_DIR" ]; then
  WORK_KB=$(du -sk "$WORK_DIR" 2>/dev/null | awk '{print $1}')
  WORK_GB=$(awk "BEGIN {printf \"%.2f\", ${WORK_KB:-0}/1048576}")
fi

MEM_PCT=$(free | awk '/Mem:/ {printf "%.1f", $3/$2 * 100}')

cat > "$OUT_FILE" <<EOF
{
  "agentName": "$AGENT_NAME",
  "hostname": "$(hostname)",
  "os": "Linux",
  "timestamp": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")",
  "disk": {
    "mountPoint": "/",
    "totalGb": $TOTAL_GB,
    "usedGb": $USED_GB,
    "freeGb": $FREE_GB,
    "usedPercent": $USED_PCT
  },
  "workDirSizeGb": $WORK_GB,
  "dockerReclaimableGb": 0,
  "memoryUsedPercent": $MEM_PCT
}
EOF
