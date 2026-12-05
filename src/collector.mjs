import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AdoPoolClient } from "./adoPoolClient.mjs";
import { evaluateFleetHealth } from "./thresholdEvaluator.mjs";
import { renderHtmlReport, renderMarkdownSummary } from "./reportGenerator.mjs";

const SAMPLE_AGENTS = [
  { poolId: 10, poolName: "Prod-Linux-Pool", agentId: 1, agentName: "azdo-lnx-01", status: "online", enabled: true, version: "3.245.0" },
  { poolId: 10, poolName: "Prod-Linux-Pool", agentId: 2, agentName: "azdo-lnx-02", status: "offline", enabled: true, version: "3.230.0" },
  { poolId: 12, poolName: "Prod-Win-Pool", agentId: 3, agentName: "azdo-win-01", status: "online", enabled: true, version: "3.245.0" }
];

const SAMPLE_TELEMETRY = [
  { agentName: "azdo-lnx-01", disk: { usedPercent: 88.4, freeGb: 29.7 }, workDirSizeGb: 148.2, dockerReclaimableGb: 41.5, memoryUsedPercent: 62, cpuLoadPercent: 35 },
  { agentName: "azdo-lnx-02", disk: { usedPercent: 52.0, freeGb: 122.0 }, workDirSizeGb: 40.0, dockerReclaimableGb: 5.0, memoryUsedPercent: 40, cpuLoadPercent: 10 },
  { agentName: "azdo-win-01", disk: { usedPercent: 77.2, freeGb: 58.1 }, workDirSizeGb: 95.4, dockerReclaimableGb: 0, memoryUsedPercent: 71, cpuLoadPercent: 44 }
];

export async function runAgentReport({ orgUrl, pat, telemetryDir, outputDir = "./reports", sample = false } = {}) {
  let agents;
  let telemetry = [];

  if (sample || !orgUrl || !pat) {
    agents = SAMPLE_AGENTS;
    telemetry = SAMPLE_TELEMETRY;
  } else {
    const client = new AdoPoolClient({ orgUrl, pat });
    agents = await client.collectAllSelfHostedAgents();
    if (telemetryDir && fs.existsSync(telemetryDir)) {
      for (const f of fs.readdirSync(telemetryDir).filter((n) => n.endsWith(".json"))) {
        telemetry.push(JSON.parse(fs.readFileSync(path.join(telemetryDir, f), "utf8")));
      }
    }
  }

  const report = evaluateFleetHealth(agents, telemetry);
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, "agent-health.json"), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(outputDir, "agent-health.html"), renderHtmlReport(report));
  fs.writeFileSync(path.join(outputDir, "agent-health.md"), renderMarkdownSummary(report));
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sample = process.argv.includes("--sample");
  const report = await runAgentReport({
    orgUrl: process.env.ADO_ORG_URL,
    pat: process.env.ADO_PAT,
    telemetryDir: process.env.TELEMETRY_DIR,
    outputDir: process.env.OUTPUT_DIR || "./reports",
    sample
  });
  console.log(`Generated report for ${report.summary.totalAgents} agents (Critical=${report.summary.critical}, Warning=${report.summary.warning})`);
}
