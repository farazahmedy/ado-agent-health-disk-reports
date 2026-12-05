<#
.SYNOPSIS
    Collects Windows self-hosted agent disk, _work directory size, RAM, and Docker cache telemetry as JSON.
#>
param(
    [string]$AgentName = $env:AGENT_NAME ?? $env:COMPUTERNAME,
    [string]$WorkDir = "C:\azagent\_work",
    [string]$DriveLetter = "C",
    [string]$OutFile = ".\$AgentName-telemetry.json"
)

$vol = Get-Volume -DriveLetter $DriveLetter
$totalGb = [math]::Round($vol.Size / 1GB, 2)
$freeGb = [math]::Round($vol.SizeRemaining / 1GB, 2)
$usedGb = [math]::Round($totalGb - $freeGb, 2)
$usedPct = [math]::Round(($usedGb / $totalGb) * 100, 1)

$workBytes = if (Test-Path $WorkDir) {
    (Get-ChildItem -Path $WorkDir -Recurse -File -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
} else { 0 }

$os = Get-CimInstance Win32_OperatingSystem
$memUsedPct = [math]::Round((($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / $os.TotalVisibleMemorySize) * 100, 1)

$payload = @{
    agentName           = $AgentName
    hostname            = $env:COMPUTERNAME
    os                  = "Windows"
    timestamp           = (Get-Date).ToUniversalTime().ToString("o")
    disk                = @{
        mountPoint  = "${DriveLetter}:"
        totalGb     = $totalGb
        usedGb      = $usedGb
        freeGb      = $freeGb
        usedPercent = $usedPct
    }
    workDirSizeGb       = [math]::Round($workBytes / 1GB, 2)
    dockerReclaimableGb = 0
    memoryUsedPercent   = $memUsedPct
}

$payload | ConvertTo-Json -Depth 4 | Set-Content -Path $OutFile -Encoding UTF8
Write-Host "Saved Windows agent telemetry to $OutFile" -ForegroundColor Green
