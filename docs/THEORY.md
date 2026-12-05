# Knowledge & Theory Guide: Azure DevOps Self-Hosted Agent Hygiene & Observability

## 1. Why Self-Hosted Agents Run Out of Disk Space
Unlike Microsoft-hosted agents (which spin up a fresh ephemeral VM for every single job and destroy it afterward), **persistent self-hosted agents** accumulate state across hundreds of runs:
1. **`_work/<N>` Source & Artifact Directories**: Each pipeline definition gets a numbered workspace (`_work/1`, `_work/2`). If `clean: true` is omitted, `node_modules`, `target/`, `bin/Debug`, and `.terraform/` grow monotonically.
2. **`_work/_tool` Tool Cache**: Multiple Node, Python, Terraform, and .NET SDK versions accumulate over months.
3. **Docker Buildx & Overlay2 Layers**: Repeated `docker build` commands leave untagged `<none>` intermediate layers and stopped containers consuming tens of gigabytes.

---

## 2. Stateful VMs vs. Ephemeral VMSS Agents
| Factor | Persistent Self-Hosted VMs | Azure VMSS Ephemeral Agents |
| :--- | :--- | :--- |
| **Disk Bloat Risk** | **High** — requires scheduled monitoring & pruning | **Low** — reimaged after every job (or short TTL) |
| **Warm Cache Speed** | Fast (local Docker/NuGet cache) | Slower cold builds unless backed by ACR cache / Pipeline Caching |
| **Maintenance Overhead** | High (OS patching, disk alerts, zombie processes) | Low (immutable golden image via Packer) |

---

## 3. Control Plane vs. Data Plane Observability
Azure DevOps's own REST API (`_apis/distributedtask/pools/{id}/agents`) tells you *whether an agent is online, what capabilities it has, and what job it is running* — **it does NOT know the agent's disk utilization, CPU load, or Docker bloat**. That is why enterprise monitoring must combine:
- **Control Plane** (ADO Distributed Task API)
- **Data Plane** (Host OS collector / Azure Monitor Agent / Telegraf)

---

## 4. Architect & Interview Q&A
1. **Q: How do you safely clean `_work` on a busy agent without breaking a running pipeline?**
   - **A**: Never delete `_work/<N>` blindly while a job is active. Either query ADO `jobrequests` to ensure `assignedRequest == null` (or `disable` the agent via `PATCH _apis/distributedtask/pools/{poolId}/agents/{agentId}` with `enabled: false`), clean folders whose `mtime > 14 days`, and re-enable the agent.
2. **Q: What is the fastest way to reclaim space on Docker-heavy build agents?**
   - **A**: Run `docker builder prune --filter "until=48h" -f` and `docker image prune -af --filter "until=168h"`.
3. **Q: Why monitor `System.Capabilities` and `Agent.Version` alongside disk?**
   - **A**: Outdated agents fail newer YAML tasks (`NodeTool`, `AzureCLI@2`) or TLS 1.3 handshakes, and missing capability drift causes builds to sit indefinitely in `notStarted` queue state.
