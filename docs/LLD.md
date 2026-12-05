# Low-Level Design (LLD): Self-Hosted Agent Health & Disk Utilization Reports

## 1. Sequence Flow

```mermaid
sequenceDiagram
    autonumber
    participant Cron as Scheduled ADO Pipeline
    participant Collector as collector.mjs
    participant ADO as ADO DistributedTask API
    participant Host as Host Telemetry JSON
    participant Eval as thresholdEvaluator.mjs
    participant Gen as reportGenerator.mjs

    Cron->>Collector: Execute scheduled run
    Collector->>ADO: GET _apis/distributedtask/pools?api-version=7.1
    ADO-->>Collector: Pool list (self-hosted pools)
    loop For each self-hosted pool
        Collector->>ADO: GET _apis/distributedtask/pools/{poolId}/agents?includeCapabilities=true&includeAssignedRequest=true
        ADO-->>Collector: Agent list (status, version, osDescription, assignedRequest)
    end
    Collector->>Host: Load host telemetry snapshots (disk, _work, docker, cpu, mem)
    Collector->>Eval: evaluateFleetHealth(mergedAgents, thresholds)
    Eval-->>Collector: Annotated agents + fleet summary counts
    Collector->>Gen: renderHtmlReport(report) + renderMarkdownSummary(report)
    Gen-->>Cron: Write reports/agent-health.html & reports/agent-health.json
```

---

## 2. Host Telemetry Contract (`AgentHostTelemetry`)
Produced by `scripts/collect-agent-host-metrics.sh` and `scripts/collect-agent-host-metrics.ps1`:
```json
{
  "agentName": "azdo-linux-01",
  "hostname": "vm-ado-lnx-01",
  "os": "Linux",
  "timestamp": "2026-12-05T17:00:00Z",
  "disk": {
    "mountPoint": "/",
    "totalGb": 256,
    "usedGb": 225,
    "freeGb": 31,
    "usedPercent": 87.9
  },
  "workDirSizeGb": 142.5,
  "dockerReclaimableGb": 38.2,
  "cpuLoadPercent": 42.1,
  "memoryUsedPercent": 64.0,
  "topWorkFolders": [
    { "folder": "_work/14", "sizeGb": 51.2 },
    { "folder": "_work/9", "sizeGb": 34.8 }
  ]
}
```

---

## 3. Severity Evaluation Rules (`src/thresholdEvaluator.mjs`)
1. `offline` agent -> `CRITICAL` (`AGENT_OFFLINE`)
2. `disk.usedPercent >= criticalDiskPercent` (default `85`) -> `CRITICAL` (`DISK_CRITICAL`)
3. `disk.usedPercent >= warnDiskPercent` (default `75`) -> `WARNING` (`DISK_WARNING`)
4. `memoryUsedPercent >= 90` -> `CRITICAL` (`MEMORY_PRESSURE`)
5. `agentVersion` older than `latestAgentVersion` -> `WARNING` (`VERSION_DRIFT`)
6. Otherwise -> `HEALTHY`

---

## 4. Test Coverage (`tests/agent-reports.test.mjs`)
- Validates merging of ADO pool agent metadata + host disk/Docker telemetry.
- Validates CRITICAL/WARNING/HEALTHY classification thresholds and remediation recommendations.
- Validates HTML and Markdown report generation (HTML escaping, summary cards, sorted critical-first rows).
