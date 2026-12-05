/**
 * Queries Azure DevOps Distributed Task Agent Pools and Agents.
 */
export class AdoPoolClient {
  constructor({ orgUrl, pat, fetchImpl = fetch }) {
    this.orgUrl = orgUrl.replace(/\/+$/, "");
    this.authHeader = `Basic ${Buffer.from(`:${pat}`).toString("base64")}`;
    this.fetchImpl = fetchImpl;
  }

  async getPools({ includeHosted = false } = {}) {
    const url = `${this.orgUrl}/_apis/distributedtask/pools?api-version=7.1`;
    const res = await this.fetchImpl(url, {
      headers: { Authorization: this.authHeader, Accept: "application/json" }
    });
    if (!res.ok) throw new Error(`ADO pools fetch failed (${res.status})`);
    const data = await res.json();
    const pools = data?.value || [];
    return includeHosted ? pools : pools.filter((p) => !p.isHosted);
  }

  async getPoolAgents(poolId) {
    const url = `${this.orgUrl}/_apis/distributedtask/pools/${poolId}/agents?includeCapabilities=true&includeAssignedRequest=true&api-version=7.1`;
    const res = await this.fetchImpl(url, {
      headers: { Authorization: this.authHeader, Accept: "application/json" }
    });
    if (!res.ok) throw new Error(`ADO agents fetch failed for pool ${poolId} (${res.status})`);
    const data = await res.json();
    return data?.value || [];
  }

  async collectAllSelfHostedAgents() {
    const pools = await this.getPools({ includeHosted: false });
    const all = [];
    for (const pool of pools) {
      const agents = await this.getPoolAgents(pool.id);
      for (const agent of agents) {
        all.push({
          poolId: pool.id,
          poolName: pool.name,
          agentId: agent.id,
          agentName: agent.name,
          status: agent.status,
          enabled: Boolean(agent.enabled),
          version: agent.version || "unknown",
          osDescription: agent.osDescription || agent.systemCapabilities?.["Agent.OS"] || "Unknown",
          busyWithBuild: agent.assignedRequest?.definition?.name || null
        });
      }
    }
    return all;
  }
}
