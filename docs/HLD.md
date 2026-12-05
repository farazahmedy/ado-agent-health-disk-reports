# High-Level Design (HLD): Self-Hosted Agent Health & Disk Utilization Reports

## 1. Executive Summary
Self-hosted Azure DevOps build agents fail silently when their `_work` workspaces, NuGet/npm caches, or Docker overlay2 layers consume 100% of disk space (`ENOSPC: No space left on device`), or when agents silently go offline / fall behind on agent binary versions.

This platform correlates **Control-Plane Metadata** (from Azure DevOps Pools API) with **Data-Plane Host Telemetry** (disk, `_work` directory sizes, Docker reclaimable space, CPU/RAM load) to surface actionable reports before builds fail.

---

## 2. Architecture Diagram

```mermaid
flowchart TB
    subgraph Agents["Self-Hosted Agent Fleet (Linux / Windows)"]
        SH["collect-agent-host-metrics.sh"]
        PS["collect-agent-host-metrics.ps1"]
        SH --> BLOB["Telemetry Drop / Pipeline Artifact / Log Analytics"]
        PS --> BLOB
    end

    subgraph ControlPlane["Azure DevOps Control Plane"]
        POOLS["GET _apis/distributedtask/pools"]
        AGENTS["GET _apis/distributedtask/pools/{id}/agents"]
    end

    subgraph Engine["Report & Alert Engine"]
        COL["collector.mjs"]
        EVAL["thresholdEvaluator.mjs"]
        HTML["HTML / Markdown / JSON Report"]
        TEAMS["Teams Critical Alert"]
        BLOB --> COL
        POOLS --> COL
        AGENTS --> COL
        COL --> EVAL --> HTML
        EVAL -->|Disk >= 85% or Offline| TEAMS
    end
```

---

## 3. Threshold & Hygiene Policy

| Metric | Healthy | Warning | Critical | Automated Remediation Option |
| :--- | :---: | :---: | :---: | :--- |
| **Root / Work Disk Used %** | `< 75%` | `75% – 84%` | `>= 85%` | Run `docker system prune -af --filter "until=72h"` and purge `_work` folders > 14 days |
| **Memory Used %** | `< 80%` | `80% – 89%` | `>= 90%` | Flag zombie compiler/Java/Node processes |
| **Agent Status** | `online` | `online` (idle > 30d) | `offline` | Restart `vstsagent` systemd/Windows service |
| **Agent Version Drift** | Latest | 1–3 minor behind | `>= 4` versions behind | Trigger ADO "Update all agents" API |
