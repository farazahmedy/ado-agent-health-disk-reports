# 🖥️ Azure DevOps Self-Hosted Agent Health & Disk Utilization Reports

[![Azure DevOps](https://img.shields.io/badge/Azure_DevOps_Pools-0078D4?style=for-the-badge&logo=azure-devops&logoColor=white)](https://azure.microsoft.com/en-us/products/devops/pipelines/)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![PowerShell](https://img.shields.io/badge/PowerShell-5391FE?style=for-the-badge&logo=powershell&logoColor=white)](https://learn.microsoft.com/en-us/powershell/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

Automated observability and hygiene reporting for **Azure DevOps Self-Hosted Agent Pools** (Linux/Windows VMs & VMSS). Combines **Azure DevOps Distributed Task Pool APIs** with **host-level telemetry** (disk `% used`, `_work` directory bloat, Docker image/volume waste, CPU/memory pressure, agent version drift, and offline/stuck agents) to generate **Executive HTML Reports**, **CSV/JSON exports**, and **Teams/Email alerts**.

---

## 📚 Architecture & Knowledge Documentation

| Document | Purpose |
| :--- | :--- |
| **[docs/HLD.md](./docs/HLD.md)** | High-Level Design — Pull-based control plane + host telemetry architecture, retention hygiene, alerting |
| **[docs/LLD.md](./docs/LLD.md)** | Low-Level Design — ADO DistributedTask API contracts, host JSON telemetry schema, threshold rules, HTML/CSV builders |
| **[docs/THEORY.md](./docs/THEORY.md)** | Deep-Dive Theory & Knowledge Base — Why `_work` & Docker cache fill agent disks, VMSS ephemeral vs stateful agents, interview Q&A |

---

## 🏗️ System Architecture Overview

```mermaid
flowchart LR
    SCHED["Scheduled Cron Pipeline<br/>(Every 6 Hours)"] --> COL["Agent Report Aggregator<br/>(src/collector.mjs)"]
    COL -->|1. Pool & Agent Status + Capabilities| ADO["ADO DistributedTask API<br/>(_apis/distributedtask/pools)"]
    HOSTS["Self-Hosted Linux/Windows Agents<br/>(collect-agent-host-metrics.sh/.ps1)"] -->|2. Disk, _work, Docker, CPU, RAM JSON| COL
    COL --> EVAL["Threshold Evaluator<br/>(CRITICAL >=85%, WARN >=75%)"]
    EVAL --> RPT["Report Generator<br/>(HTML + JSON + Markdown)"]
    EVAL --> ALERT["Teams / Email Digest"]
```

---

## 📁 Repository Structure

```text
ado-agent-health-disk-reports/
├── docs/
│   ├── HLD.md
│   ├── LLD.md
│   └── THEORY.md
├── src/
│   ├── adoPoolClient.mjs                  # Queries ADO Pools, Agents, Capabilities & JobRequests
│   ├── thresholdEvaluator.mjs             # Classifies Disk/Memory/CPU/VersionDrift/Offline severity
│   ├── reportGenerator.mjs                # Generates styled HTML, Markdown, and JSON executive reports
│   └── collector.mjs                      # CLI/Orchestrator merging ADO pool metadata with host telemetry
├── scripts/
│   ├── collect-agent-host-metrics.ps1     # Windows agent disk, _work folders, RAM & Docker telemetry
│   └── collect-agent-host-metrics.sh      # Linux agent df, du -sh _work/*, memory & Docker telemetry
├── pipelines/
│   ├── scheduled-agent-health-report.yml  # Scheduled ADO pipeline publishing HTML report artifact
│   └── terraform-deploy.yml               # Multi-stage Terraform CI/CD deployment pipeline
├── infra/
│   ├── versions.tf
│   ├── variables.tf
│   ├── main.tf                            # Storage Account + Container App Scheduled Job + Log Analytics
│   ├── outputs.tf
│   └── terraform.tfvars.example
├── tests/
│   └── agent-reports.test.mjs
├── .env.example
├── .gitignore
└── package.json
```

---

## 🚀 How It Works & Quickstart

```bash
# Run automated tests
npm test

# Generate a sample report from local telemetry fixtures or live ADO org
node src/collector.mjs --sample

# Provision Azure Storage + Scheduled Collector Job via Terraform
cd infra && cp terraform.tfvars.example terraform.tfvars && terraform init && terraform apply
```
