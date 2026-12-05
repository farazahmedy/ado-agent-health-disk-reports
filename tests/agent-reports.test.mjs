import test from "node:test";
import assert from "node:assert/strict";
import { evaluateFleetHealth } from "../src/thresholdEvaluator.mjs";
import { renderHtmlReport, renderMarkdownSummary } from "../src/reportGenerator.mjs";
import { AdoPoolClient } from "../src/adoPoolClient.mjs";

test("evaluateFleetHealth sorts critical disk and offline agents first", () => {
  const agents = [
    { poolName: "Default", agentName: "agent-healthy", status: "online", enabled: true, version: "3.245.0" },
    { poolName: "Default", agentName: "agent-disk-crit", status: "online", enabled: true, version: "3.245.0" },
    { poolName: "Default", agentName: "agent-offline", status: "offline", enabled: true, version: "3.230.0" }
  ];
  const telemetry = [
    { agentName: "agent-healthy", disk: { usedPercent: 40, freeGb: 150 }, memoryUsedPercent: 50, dockerReclaimableGb: 2 },
    { agentName: "agent-disk-crit", disk: { usedPercent: 91, freeGb: 20 }, memoryUsedPercent: 70, dockerReclaimableGb: 28 }
  ];

  const report = evaluateFleetHealth(agents, telemetry);
  assert.equal(report.summary.critical, 2);
  assert.equal(report.summary.healthy, 1);
  assert.equal(report.agents[0].agentName, "agent-disk-crit");
  assert.ok(report.agents[0].findings.some((f) => f.code === "DISK_CRITICAL"));
  assert.ok(report.agents[0].findings.some((f) => f.code === "DOCKER_BLOAT"));
});

test("renderHtmlReport and renderMarkdownSummary escape HTML and include agent details", () => {
  const report = evaluateFleetHealth(
    [{ poolName: "Prod<Pool>", agentName: "vm-01", status: "online", enabled: true, version: "3.245.0" }],
    [{ agentName: "vm-01", disk: { usedPercent: 78, freeGb: 45 }, workDirSizeGb: 88, dockerReclaimableGb: 10 }]
  );

  const html = renderHtmlReport(report);
  assert.ok(html.includes("Prod&lt;Pool&gt;"));
  assert.ok(html.includes("WARNING"));

  const md = renderMarkdownSummary(report);
  assert.ok(md.includes("| Prod<Pool> | vm-01 |"));
});

test("AdoPoolClient collects only self-hosted pools by default", async () => {
  const mockFetch = async (url) => {
    if (url.endsWith("/pools?api-version=7.1")) {
      return new Response(
        JSON.stringify({
          value: [
            { id: 1, name: "Azure Pipelines", isHosted: true },
            { id: 9, name: "SelfHosted-AKS", isHosted: false }
          ]
        }),
        { status: 200 }
      );
    }
    if (url.includes("/pools/9/agents")) {
      return new Response(
        JSON.stringify({ value: [{ id: 100, name: "lnx-01", status: "online", enabled: true, version: "3.245.0" }] }),
        { status: 200 }
      );
    }
    return new Response("Not Found", { status: 404 });
  };

  const client = new AdoPoolClient({ orgUrl: "https://dev.azure.com/org", pat: "pat", fetchImpl: mockFetch });
  const agents = await client.collectAllSelfHostedAgents();
  assert.equal(agents.length, 1);
  assert.equal(agents[0].poolName, "SelfHosted-AKS");
});
