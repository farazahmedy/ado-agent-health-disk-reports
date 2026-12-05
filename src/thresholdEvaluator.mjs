const DEFAULT_THRESHOLDS = {
  diskWarnPercent: 75,
  diskCriticalPercent: 85,
  memoryCriticalPercent: 90,
  cpuWarnPercent: 85
};

/**
 * Combines ADO control-plane agent metadata with host telemetry and assigns health severity.
 */
export function evaluateAgentHealth(agent, hostTelemetry = null, thresholds = DEFAULT_THRESHOLDS) {
  const findings = [];
  let severity = "HEALTHY";

  const promote = (level) => {
    const rank = { HEALTHY: 0, WARNING: 1, CRITICAL: 2 };
    if (rank[level] > rank[severity]) severity = level;
  };

  if (agent.status !== "online") {
    promote("CRITICAL");
    findings.push({ code: "AGENT_OFFLINE", message: `Agent is ${agent.status} (enabled=${agent.enabled})` });
  }

  const diskPct = hostTelemetry?.disk?.usedPercent ?? null;
  if (diskPct !== null) {
    if (diskPct >= thresholds.diskCriticalPercent) {
      promote("CRITICAL");
      findings.push({
        code: "DISK_CRITICAL",
        message: `Disk usage ${diskPct}% >= ${thresholds.diskCriticalPercent}% (Free: ${hostTelemetry.disk.freeGb} GB)`
      });
    } else if (diskPct >= thresholds.diskWarnPercent) {
      promote("WARNING");
      findings.push({
        code: "DISK_WARNING",
        message: `Disk usage ${diskPct}% >= ${thresholds.diskWarnPercent}%`
      });
    }
  }

  const memPct = hostTelemetry?.memoryUsedPercent ?? null;
  if (memPct !== null && memPct >= thresholds.memoryCriticalPercent) {
    promote("CRITICAL");
    findings.push({ code: "MEMORY_CRITICAL", message: `Memory usage ${memPct}% >= ${thresholds.memoryCriticalPercent}%` });
  }

  const cpuPct = hostTelemetry?.cpuLoadPercent ?? null;
  if (cpuPct !== null && cpuPct >= thresholds.cpuWarnPercent) {
    promote("WARNING");
    findings.push({ code: "CPU_HIGH", message: `CPU load ${cpuPct}% >= ${thresholds.cpuWarnPercent}%` });
  }

  if ((hostTelemetry?.dockerReclaimableGb || 0) >= 20) {
    findings.push({
      code: "DOCKER_BLOAT",
      message: `${hostTelemetry.dockerReclaimableGb} GB reclaimable Docker cache`
    });
  }

  return {
    ...agent,
    telemetry: hostTelemetry,
    severity,
    findings
  };
}

export function evaluateFleetHealth(agents, telemetryList = [], thresholds = DEFAULT_THRESHOLDS) {
  const telemetryByName = new Map(telemetryList.map((t) => [t.agentName.toLowerCase(), t]));
  const evaluated = agents.map((a) => evaluateAgentHealth(a, telemetryByName.get(a.agentName.toLowerCase()) || null, thresholds));

  const rank = { CRITICAL: 0, WARNING: 1, HEALTHY: 2 };
  evaluated.sort((a, b) => rank[a.severity] - rank[b.severity] || (b.telemetry?.disk?.usedPercent || 0) - (a.telemetry?.disk?.usedPercent || 0));

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalAgents: evaluated.length,
      critical: evaluated.filter((a) => a.severity === "CRITICAL").length,
      warning: evaluated.filter((a) => a.severity === "WARNING").length,
      healthy: evaluated.filter((a) => a.severity === "HEALTHY").length,
      offline: evaluated.filter((a) => a.status !== "online").length
    },
    agents: evaluated
  };
}
