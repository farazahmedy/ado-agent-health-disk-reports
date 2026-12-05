function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderMarkdownSummary(report) {
  const s = report.summary;
  const lines = [
    `# Azure DevOps Agent Fleet Health Report`,
    `Generated: ${report.generatedAt}`,
    ``,
    `- **Total Agents**: ${s.totalAgents} | **Critical**: ${s.critical} | **Warning**: ${s.warning} | **Healthy**: ${s.healthy} | **Offline**: ${s.offline}`,
    ``,
    `| Pool | Agent | Status | Disk % | Free GB | _work GB | Docker Reclaimable | Severity | Findings |`,
    `| :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- | :--- |`
  ];

  for (const a of report.agents) {
    const t = a.telemetry;
    lines.push(
      `| ${a.poolName} | ${a.agentName} | ${a.status} | ${t?.disk?.usedPercent ?? "N/A"} | ${t?.disk?.freeGb ?? "N/A"} | ${t?.workDirSizeGb ?? "N/A"} | ${t?.dockerReclaimableGb ?? "N/A"} | **${a.severity}** | ${a.findings.map((f) => f.message).join("; ") || "OK"} |`
    );
  }
  return lines.join("\n");
}

export function renderHtmlReport(report) {
  const s = report.summary;
  const rows = report.agents
    .map((a) => {
      const t = a.telemetry;
      const badgeColor = a.severity === "CRITICAL" ? "#d13438" : a.severity === "WARNING" ? "#ca5010" : "#107c10";
      return `<tr>
        <td>${escapeHtml(a.poolName)}</td>
        <td><strong>${escapeHtml(a.agentName)}</strong></td>
        <td>${escapeHtml(a.status)}</td>
        <td>${escapeHtml(a.version)}</td>
        <td>${t?.disk?.usedPercent != null ? `${t.disk.usedPercent}%` : "N/A"}</td>
        <td>${t?.disk?.freeGb != null ? `${t.disk.freeGb} GB` : "N/A"}</td>
        <td>${t?.workDirSizeGb != null ? `${t.workDirSizeGb} GB` : "N/A"}</td>
        <td>${t?.dockerReclaimableGb != null ? `${t.dockerReclaimableGb} GB` : "N/A"}</td>
        <td><span style="background:${badgeColor};color:#fff;padding:2px 8px;border-radius:4px;font-weight:600">${escapeHtml(a.severity)}</span></td>
        <td>${escapeHtml(a.findings.map((f) => f.message).join(" | ") || "Healthy")}</td>
      </tr>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>ADO Agent Health &amp; Disk Utilization Report</title>
<style>
  body { font-family: Segoe UI, Arial, sans-serif; margin: 24px; background: #0f172a; color: #e2e8f0; }
  .cards { display: flex; gap: 12px; margin-bottom: 20px; }
  .card { background: #1e293b; padding: 14px 20px; border-radius: 8px; min-width: 120px; }
  table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 8px; overflow: hidden; }
  th, td { padding: 10px 12px; border-bottom: 1px solid #334155; text-align: left; font-size: 13px; }
  th { background: #0284c7; color: #fff; }
</style>
</head>
<body>
  <h1>Azure DevOps Self-Hosted Agent Health &amp; Disk Report</h1>
  <p>Generated at: ${escapeHtml(report.generatedAt)}</p>
  <div class="cards">
    <div class="card"><div>Total Agents</div><h2>${s.totalAgents}</h2></div>
    <div class="card"><div>Critical</div><h2 style="color:#f87171">${s.critical}</h2></div>
    <div class="card"><div>Warning</div><h2 style="color:#fbbf24">${s.warning}</h2></div>
    <div class="card"><div>Healthy</div><h2 style="color:#4ade80">${s.healthy}</h2></div>
  </div>
  <table>
    <thead>
      <tr><th>Pool</th><th>Agent</th><th>Status</th><th>Version</th><th>Disk Used</th><th>Free</th><th>_work</th><th>Docker Cache</th><th>Severity</th><th>Findings</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
}
