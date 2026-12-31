# Configures Kiro IDE globally on this Windows laptop (~/.kiro/) with Gemini Core Agent
$ErrorActionPreference = 'Stop'

$kiroBin = "$env:LOCALAPPDATA\Programs\Kiro\bin"
$userKiroDir = Join-Path $env:USERPROFILE ".kiro"
$agentsDir = Join-Path $userKiroDir "agents"
$settingsDir = Join-Path $userKiroDir "settings"

New-Item -ItemType Directory -Force -Path $agentsDir | Out-Null
New-Item -ItemType Directory -Force -Path $settingsDir | Out-Null

$repoRoot = Split-Path -Parent $PSScriptRoot
Copy-Item -Path (Join-Path $repoRoot ".kiro\agents\gemini-core.md") -Destination (Join-Path $agentsDir "gemini-core.md") -Force

$mcpServerScript = (Join-Path $repoRoot "scripts\gemini-mcp-server.mjs") -replace '\\', '/'
$globalMcp = @{
  mcpServers = @{
    "gemini-core" = @{
      command = "node"
      args = @($mcpServerScript)
      env = @{
        GEMINI_API_KEY = '${GEMINI_API_KEY}'
        GEMINI_MODEL = "gemini-2.5-pro"
      }
      disabled = $false
      autoApprove = @(
        "gemini_health_check",
        "gemini_architect_spec",
        "gemini_pr_code_reviewer",
        "gemini_explain_lifecycle"
      )
    }
  }
} | ConvertTo-Json -Depth 6

Set-Content -Path (Join-Path $settingsDir "mcp.json") -Value $globalMcp -Encoding UTF8

# Ensure Kiro bin is in User PATH
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($userPath -notlike "*$kiroBin*" -and (Test-Path $kiroBin)) {
  [Environment]::SetEnvironmentVariable("Path", "$userPath;$kiroBin", "User")
}

Write-Output "Kiro laptop setup complete:"
Write-Output " - Global Agent : $agentsDir\gemini-core.md"
Write-Output " - Global MCP   : $settingsDir\mcp.json"
Write-Output " - Kiro CLI Bin : $kiroBin\kiro.cmd"
