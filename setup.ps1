<#
.SYNOPSIS
  Sets up this project on your machine: installs the tools it needs, starts the
  database, configures GitHub and your coding agent, and checks that the app runs.

.DESCRIPTION
  Run it from the project folder:

    powershell -ExecutionPolicy Bypass -File .\setup.ps1

  It is safe to run again at any time. Finished phases are skipped, so after a
  restart or a pause it continues where it stopped.

  Phases: tools, install, settings, github, agent, verify.

.PARAMETER Status
  Show which phases are finished and what is left for you to do.

.PARAMETER Reset
  Forget the saved progress. Your .env file is kept.

.PARAMETER Agent
  The coding agent you use: opencode, claude, or both. Skips the question.

.PARAMETER SkipGithub
  Do not create or push to a GitHub repository.

.PARAMETER NonInteractive
  Never ask a question. Anything that needs a person is listed at the end
  instead. Use this when an AI agent runs the script.

.PARAMETER NoBrowser
  Do not open the smoke page in your browser when setup finishes.

.PARAMETER StopDev
  Stop the dev servers that the verify phase started.

.EXAMPLE
  .\setup.ps1

.EXAMPLE
  .\setup.ps1 -Status

.EXAMPLE
  .\setup.ps1 -Agent opencode -NonInteractive
#>
[CmdletBinding()]
param(
  [switch]$Status,
  [switch]$Reset,
  [ValidateSet("opencode", "claude", "both")]
  [string]$Agent,
  [switch]$SkipGithub,
  [switch]$NonInteractive,
  [switch]$NoBrowser,
  [switch]$StopDev
)

# ---------------------------------------------------------------------------
# Setup
# ---------------------------------------------------------------------------

$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot

$script:Root = $PSScriptRoot
$script:StatePath = Join-Path $PSScriptRoot ".setup-state.json"
$script:EnvPath = Join-Path $PSScriptRoot ".env"
$script:LogDir = Join-Path $PSScriptRoot ".setup-logs"
$script:Utf8 = New-Object System.Text.UTF8Encoding $false
$script:Todo = New-Object System.Collections.ArrayList
$script:PhaseNames = [ordered]@{
  tools = "Tools installed"
  install = "Dependencies and database ready"
  settings = "Settings in .env"
  github = "GitHub repository and code scanning"
  agent = "Coding agent connected"
  verify = "App checked and running"
}

function Write-Title($text) { Write-Host ""; Write-Host $text -ForegroundColor Cyan }
function Write-Ok($text) { Write-Host "  ok        $text" -ForegroundColor Green }
function Write-Info($text) { Write-Host "  $text" }
function Write-Warn($text) { Write-Host "  $text" -ForegroundColor Yellow }
function Write-Err($text) { Write-Host "  $text" -ForegroundColor Red }

function Add-Todo($text) { [void]$script:Todo.Add($text) }

# Runs a command quietly and returns its exit code. Output the user should see
# is written to a log file.
function Invoke-Quiet([string]$command, [string]$logName) {
  $log = Join-Path $script:LogDir $logName
  cmd /c "$command > `"$log`" 2>&1"
  return $LASTEXITCODE
}

function Show-Log([string]$logName, [int]$lines = 15) {
  $log = Join-Path $script:LogDir $logName
  if (Test-Path $log) { Get-Content $log -Tail $lines | ForEach-Object { Write-Info $_ } }
}

# ---------------------------------------------------------------------------
# Saved progress
# ---------------------------------------------------------------------------

function Load-State {
  if (Test-Path $script:StatePath) {
    try {
      $state = Get-Content $script:StatePath -Raw | ConvertFrom-Json
      $state.completed = @($state.completed)
      $state.devPids = @($state.devPids)
      return $state
    } catch {
      Write-Warn "The saved progress file could not be read and will be recreated."
    }
  }
  return [pscustomobject]@{ completed = @(); agent = $null; devPids = @() }
}

function Save-State($state) {
  [IO.File]::WriteAllText($script:StatePath, ($state | ConvertTo-Json -Depth 5), $script:Utf8)
}

function Complete-Phase($state, $name) {
  if (@($state.completed) -notcontains $name) {
    $state.completed = @($state.completed) + $name
    Save-State $state
  }
  Write-Host ""
}

function Test-Done($state, $name) { return @($state.completed) -contains $name }

function Enter-Phase($number, $name) {
  Write-Title ("Phase {0} of {1}: {2}" -f $number, $script:PhaseNames.Count, $name)
}

function Stop-Setup($message) {
  Write-Host ""
  Write-Err "Setup stopped: $message"
  if ($script:Todo.Count -gt 0) {
    Show-Todo
  } else {
    Write-Host "Run setup again after fixing it; it continues from where it stopped."
  }
  exit 1
}

function Show-Todo {
  Write-Host ""
  if ($script:Todo.Count -eq 0) {
    Write-Host "Setup complete. Nothing left to do." -ForegroundColor Green
    return
  }
  Write-Host "Left for you:" -ForegroundColor Yellow
  for ($i = 0; $i -lt $script:Todo.Count; $i++) {
    Write-Host ("  {0}. {1}" -f ($i + 1), $script:Todo[$i])
  }
}

# ---------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------

function Test-Command([string]$name) {
  return $null -ne (Get-Command $name -ErrorAction SilentlyContinue)
}

function Add-ToUserPath([string]$dir) {
  if (-not (Test-Path $dir)) { return }
  $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
  $parts = @($userPath -split ";" | Where-Object { $_ })
  if ($parts -notcontains $dir) {
    [Environment]::SetEnvironmentVariable("Path", (($parts + $dir) -join ";"), "User")
    Write-Info "Added $dir to your PATH"
  }
  $env:Path = "$dir;$env:Path"
}

function Refresh-Path {
  $machine = [Environment]::GetEnvironmentVariable("Path", "Machine")
  $user = [Environment]::GetEnvironmentVariable("Path", "User")
  $env:Path = "$machine;$user;$env:Path"
}

function Test-PortFree([int]$port) {
  return $null -eq (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

function Find-FreePort([int]$start) {
  $port = $start
  while (-not (Test-PortFree $port)) { $port++ }
  return $port
}

function Test-Url([string]$url) {
  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 5
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

# Waits until a condition is true. Returns $true or $false.
function Wait-Until([scriptblock]$condition, [int]$seconds) {
  $deadline = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $deadline) {
    if (& $condition) { return $true }
    Start-Sleep -Seconds 2
  }
  return $false
}

# Reads a value from .env. Returns $null when it is not set.
function Read-EnvValue([string]$name) {
  if (-not (Test-Path $script:EnvPath)) { return $null }
  $match = Select-String -Path $script:EnvPath -Pattern "^$name=(.*)$" | Select-Object -First 1
  if ($match) { return $match.Matches[0].Groups[1].Value.Trim() }
  return $null
}

# Sets a value in .env. Replaces an existing line (also a commented example line)
# or appends a new one. The file is written without a BOM.
function Set-EnvValue([string]$name, [string]$value) {
  $text = ""
  if (Test-Path $script:EnvPath) { $text = [IO.File]::ReadAllText($script:EnvPath) }
  $pattern = "(?m)^#?\s*$name=.*$"
  $line = "$name=$value"
  if ([regex]::IsMatch($text, $pattern)) {
    $text = [regex]::Replace($text, $pattern, [System.Text.RegularExpressions.MatchEvaluator] { param($m) $line })
  } else {
    if ($text.Length -gt 0 -and -not $text.EndsWith("`n")) { $text += "`n" }
    $text += "$line`n"
  }
  [IO.File]::WriteAllText($script:EnvPath, $text, $script:Utf8)
}

function Read-Secret([string]$prompt) {
  $secure = Read-Host -Prompt $prompt -AsSecureString
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringAuto($pointer)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  }
}

# Reads PORT, WEB_PORT and POSTGRES_PORT from .env with the documented defaults.
function Get-Ports {
  $ports = @{}
  foreach ($pair in @(@("PORT", 3000), @("WEB_PORT", 5173), @("POSTGRES_PORT", 5432))) {
    $value = Read-EnvValue $pair[0]
    $ports[$pair[0]] = if ($value) { [int]$value } else { [int]$pair[1] }
  }
  return $ports
}

# ---------------------------------------------------------------------------
# Phase 1: tools
# ---------------------------------------------------------------------------

function Install-TrivyAlias {
  if (Test-Command "trivy") { return }
  $packages = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages"
  $exe = Get-ChildItem $packages -Directory -Filter "AquaSecurity.Trivy*" -ErrorAction SilentlyContinue |
    ForEach-Object { Join-Path $_.FullName "trivy.exe" } |
    Where-Object { Test-Path $_ } |
    Select-Object -First 1
  if ($exe) { Add-ToUserPath (Split-Path $exe) }
}

function Wait-ForDocker([int]$seconds = 300) {
  $desktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
  return Wait-Until {
    cmd /c "docker info >nul 2>&1"
    if ($LASTEXITCODE -eq 0) { return $true }
    if (-not (Get-Process "Docker Desktop" -ErrorAction SilentlyContinue) -and (Test-Path $desktop)) {
      Start-Process $desktop
    }
    return $false
  } $seconds
}

function Invoke-ToolsPhase($state) {
  $tools = @(
    @{ Name = "Git"; Command = "git"; Winget = "Git.Git" },
    @{ Name = "Node.js LTS"; Command = "node"; Winget = "OpenJS.NodeJS.LTS" },
    @{ Name = "Bun"; Command = "bun"; Script = "irm bun.sh/install.ps1 | iex"; Path = (Join-Path $env:USERPROFILE ".bun\bin") },
    @{ Name = "Docker Desktop"; Command = "docker"; Winget = "Docker.DockerDesktop" },
    @{ Name = "GitHub CLI"; Command = "gh"; Winget = "GitHub.cli" },
    @{ Name = "Trivy"; Command = "trivy"; Winget = "AquaSecurity.Trivy"; Fixup = "Install-TrivyAlias" },
    @{ Name = "OpenGrep"; Command = "opengrep"; Script = "irm https://raw.githubusercontent.com/opengrep/opengrep/main/install.ps1 | iex"; Path = (Join-Path $env:USERPROFILE ".opengrep\cli\latest") }
  )

  # Tools installed earlier may not be on this session's PATH yet.
  Refresh-Path
  foreach ($tool in $tools) {
    if (Test-Command $tool.Command) { Write-Ok $tool.Name }
  }
  $missing = @($tools | Where-Object { -not (Test-Command $_.Command) })
  if ($missing.Count -eq 0) { Complete-Phase $state "tools"; return }

  $answer = "y"
  if (-not $NonInteractive) {
    $names = ($missing | ForEach-Object { $_.Name }) -join ", "
    $answer = Read-Host "  Install $names now with their official installers? Windows may ask for permission. [Y/n]"
  }
  if ($answer -and $answer.Trim() -notmatch "^(y|yes)?$") {
    foreach ($tool in $missing) { Add-Todo "Install $($tool.Name)" }
    Stop-Setup "Setup stopped because required tools are missing."
  }

  foreach ($tool in @($missing | Where-Object { $_.Winget })) {
    Write-Info "Installing $($tool.Name)..."
    $code = Invoke-Quiet ("winget install --id {0} -e --silent --accept-package-agreements --accept-source-agreements --disable-interactivity" -f $tool.Winget) "winget.log"
    Refresh-Path
    if ($tool.Fixup) { & $tool.Fixup }
    if ($code -eq 0 -and (Test-Command $tool.Command)) { Write-Ok "$($tool.Name) installed" }
    else { Write-Warn "$($tool.Name) did not install. See .setup-logs\winget.log" }
  }

  foreach ($tool in @($missing | Where-Object { $_.Script })) {
    Write-Info "Installing $($tool.Name)..."
    $code = Invoke-Quiet ("powershell -NoProfile -ExecutionPolicy Bypass -c `"{0}`"" -f $tool.Script) "install-$($tool.Command).log"
    Refresh-Path
    if ($tool.Path) { Add-ToUserPath $tool.Path }
    if ($code -eq 0 -and (Test-Command $tool.Command)) { Write-Ok "$($tool.Name) installed" }
    else { Write-Warn "$($tool.Name) did not install. See .setup-logs\install-$($tool.Command).log" }
  }

  Refresh-Path
  $stillMissing = @($tools | Where-Object { -not (Test-Command $_.Command) })
  if ($stillMissing.Count -gt 0) {
    foreach ($tool in $stillMissing) { Add-Todo "Install $($tool.Name), then run setup again" }
    Stop-Setup "Some tools are still missing."
  }

  Write-Info "Waiting for Docker Desktop to start..."
  if (Wait-ForDocker) {
    Write-Ok "Docker Desktop is running"
  } else {
    Add-Todo "Open Docker Desktop and finish its first-run setup (it may ask you to restart or sign out), then run setup again"
    Stop-Setup "Docker Desktop is not running yet."
  }

  Complete-Phase $state "tools"
}

# ---------------------------------------------------------------------------
# Phase 2: dependencies and database
# ---------------------------------------------------------------------------

function Ensure-Env {
  if (Test-Path $script:EnvPath) { return }
  Copy-Item (Join-Path $script:Root ".env.example") $script:EnvPath
  $bytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  Set-EnvValue "BETTER_AUTH_SECRET" ([Convert]::ToBase64String($bytes))
  Write-Ok ".env created (Better Auth secret generated)"

  # Pick free ports now. Your .env keeps them, so they only change if you edit the file.
  foreach ($pair in @(@("POSTGRES_PORT", "DATABASE_URL", 5432), @("PORT", $null, 3000), @("WEB_PORT", $null, 5173))) {
    $name = $pair[0]
    $port = [int](Read-EnvValue $name)
    if (Test-PortFree $port) { continue }
    $free = Find-FreePort ($port + 1)
    Set-EnvValue $name $free
    if ($pair[1]) {
      $url = Read-EnvValue $pair[1]
      Set-EnvValue $pair[1] ($url -replace ":$port/", ":$free/")
    }
    Write-Info "Port $port is in use by another program; this project will use $free instead ($name)"
  }
}

function Invoke-InstallPhase($state) {
  if (Test-Done $state "install") { Write-Ok "already done"; return }
  Ensure-Env
  $ports = Get-Ports

  Write-Info "Installing packages..."
  $code = Invoke-Quiet "bun install" "bun-install.log"
  if ($code -ne 0) { Show-Log "bun-install.log"; Stop-Setup "Package installation failed." }
  Write-Ok "Packages installed"

  Write-Info "Starting Postgres on port $($ports.POSTGRES_PORT)..."
  $code = Invoke-Quiet "docker compose up -d" "docker-compose.log"
  if ($code -ne 0) {
    # The usual cause is a port that became busy after .env was created.
    $free = Find-FreePort ($ports.POSTGRES_PORT + 1)
    Set-EnvValue "POSTGRES_PORT" $free
    Set-EnvValue "DATABASE_URL" "postgres://postgres:postgres@localhost:$free/app"
    Write-Info "Port $($ports.POSTGRES_PORT) is in use; switched Postgres to port $free"
    $code = Invoke-Quiet "docker compose up -d" "docker-compose.log"
    if ($code -ne 0) { Show-Log "docker-compose.log"; Stop-Setup "Postgres could not be started." }
  }
  $ready = Wait-Until {
    $code = Invoke-Quiet "docker compose exec -T postgres pg_isready -U postgres -d app" "pg-isready.log"
    return $code -eq 0
  } 90
  if (-not $ready) { Show-Log "docker-compose.log"; Stop-Setup "Postgres did not become ready in time." }
  Write-Ok "Postgres is ready"

  Write-Info "Creating the auth tables..."
  $code = Invoke-Quiet "bunx auth@latest migrate --yes" "auth-migrate.log"
  if ($code -ne 0) { Show-Log "auth-migrate.log"; Stop-Setup "The auth tables could not be created." }
  Write-Ok "Auth tables created"

  Complete-Phase $state "install"
}

# ---------------------------------------------------------------------------
# Phase 3: settings
# ---------------------------------------------------------------------------

function Test-UserKey {
  foreach ($scope in @("User", "Machine")) {
    if ([Environment]::GetEnvironmentVariable("ANTHROPIC_API_KEY", $scope)) { return $true }
  }
  return $false
}

function Invoke-SettingsPhase($state) {
  $ports = Get-Ports
  Write-Info ("App:   http://localhost:{0}   API: http://localhost:{1}   Postgres: port {2}" -f $ports.WEB_PORT, $ports.PORT, $ports.POSTGRES_PORT)

  $hasKey = [bool](Read-EnvValue "ANTHROPIC_API_KEY")
  if (-not $hasKey -and (Test-UserKey)) {
    Write-Ok "Model key found in your Windows environment; the app will use it"
    $hasKey = $true
  }
  if (-not $hasKey) {
    if ($NonInteractive) {
      Add-Todo "Add your model key to .env as ANTHROPIC_API_KEY (the app runs without it; AI features stay off)"
    } else {
      Write-Info "The app needs a key to call a model. Paste it here; it is stored in .env, which is never committed."
      $key = Read-Secret "  Anthropic or Verda API key (press Enter to skip)"
      if ($key) {
        Set-EnvValue "ANTHROPIC_API_KEY" $key
        Write-Ok "Model key saved"
        $base = Read-Host "  API base URL (press Enter for Anthropic; paste your provider's URL for Verda or another provider)"
        if ($base) { Set-EnvValue "AI_BASE_URL" $base.Trim("/") }
      } else {
        Add-Todo "Add your model key to .env as ANTHROPIC_API_KEY (the app runs without it; AI features stay off)"
      }
    }
  } else {
    Write-Ok "Model key is set"
  }

  Complete-Phase $state "settings"
}

# ---------------------------------------------------------------------------
# Phase 4: GitHub
# ---------------------------------------------------------------------------

function Invoke-GithubPhase($state) {
  if (Test-Done $state "github") { Write-Ok "already done"; return }
  if ($SkipGithub) { Write-Info "skipped"; return }

  cmd /c "gh auth status >nul 2>&1"
  if ($LASTEXITCODE -ne 0) {
    if ($NonInteractive) {
      Add-Todo "Sign in to GitHub: run 'gh auth login', then run setup again"
      return
    }
    Write-Info "Signing in to GitHub (a browser opens)..."
    gh auth login --web --git-protocol https
    cmd /c "gh auth status >nul 2>&1"
    if ($LASTEXITCODE -ne 0) { Add-Todo "Sign in to GitHub: run 'gh auth login', then run setup again"; return }
  }
  Write-Ok "Signed in to GitHub"

  # A repository is needed: create one when this folder is not in one yet.
  $repo = ""
  $result = cmd /c "gh repo view --json nameWithOwner --jq .nameWithOwner 2>nul"
  if ($LASTEXITCODE -eq 0) { $repo = ($result | Select-Object -First 1).Trim() }

  if (-not $repo) {
    if (-not (Test-Path (Join-Path $script:Root ".git"))) {
      git init -b main | Out-Null
      Write-Ok "Git repository created"
    }
    cmd /c "git rev-parse --verify HEAD >nul 2>&1"
    if ($LASTEXITCODE -ne 0) {
      if (-not (git config user.email)) {
        $user = gh api user 2>$null | ConvertFrom-Json
        if ($user) {
          git config user.name $user.login
          git config user.email "$($user.id)+$($user.login)@users.noreply.github.com"
        }
      }
      git add -A
      git commit -m "Initial commit" --quiet
      Write-Ok "Initial commit created"
    }

    $name = Split-Path $script:Root -Leaf
    $visibility = "private"
    if (-not $NonInteractive) {
      $answer = Read-Host "  Create a GitHub repository named '$name'? Type a different name, or press Enter to use it (leave empty and press Enter to skip)"
      if (-not $answer) { Add-Todo "Create a GitHub repository for this project, then run setup again"; return }
      $name = $answer
      $answer = Read-Host "  Who can see it? Press Enter for private, or type 'public'"
      if ($answer -match "^pub") { $visibility = "public" }
    }
    $code = Invoke-Quiet "gh repo create `"$name`" --$visibility --source . --remote origin --push" "gh-repo-create.log"
    if ($code -ne 0) { Show-Log "gh-repo-create.log"; Add-Todo "Create a GitHub repository for this project, then run setup again"; return }
    $result = cmd /c "gh repo view --json nameWithOwner --jq .nameWithOwner 2>nul"
    $repo = ($result | Select-Object -First 1).Trim()
    Write-Ok "Repository $repo created and pushed ($visibility)"
  } else {
    Write-Ok "Repository $repo"
  }

  # CodeQL runs through GitHub's own code scanning. It is free on public
  # repositories; private ones need a GitHub Code Security subscription.
  $code = Invoke-Quiet "gh api --method PATCH repos/$repo/code-scanning/default-setup -f state=configured" "gh-code-scanning.log"
  if ($code -eq 0) {
    Write-Ok "Code scanning (CodeQL) is on"
  } else {
    Add-Todo "Turn on code scanning yourself: GitHub > your repository > Settings > Code security (private repositories need GitHub Code Security)"
  }

  Complete-Phase $state "github"
}

# ---------------------------------------------------------------------------
# Phase 5: coding agent
# ---------------------------------------------------------------------------

function Resolve-Agent($state) {
  if ($Agent) { return $Agent }
  if ($state.agent) { return $state.agent }
  if ($env:OPENCODE_SESSION_ID) { return "opencode" }
  if ($env:CLAUDECODE) { return "claude" }
  if ($NonInteractive) { return $null }
  Write-Host ""
  Write-Host "  Which coding agent do you use?"
  Write-Host "    1  OpenCode"
  Write-Host "    2  Claude Code"
  Write-Host "    3  Both"
  $answer = Read-Host "  Choose 1, 2 or 3 (press Enter for 1)"
  switch -Regex ($answer) {
    "^2$" { return "claude" }
    "^3$" { return "both" }
    default { return "opencode" }
  }
}

function Connect-Opencode {
  if (-not (Test-Command "opencode")) {
    Add-Todo "Install OpenCode, then run 'opencode mcp auth icons8' in this folder and save a GitHub token (see the note in opencode.jsonc)"
    return
  }
  # Symbols such as the check mark can arrive garbled, so keep plain text only.
  $list = ((opencode mcp list 2>&1 | ForEach-Object { "$_" }) -join "`n") -replace "[^\x20-\x7E\r\n]", " "
  foreach ($server in @("github", "icons8")) {
    # A server only counts as connected when the list says so. Anything else
    # (needs authentication, an error) is handled below.
    if ($list -match "(?m)^\W*$server\s+connected\s*$") {
      Write-Ok "MCP server $server"
      continue
    }
    if ($server -eq "github") {
      # GitHub's MCP server does not support the automatic sign-in that
      # 'opencode mcp auth' uses. opencode.jsonc sends a personal access token
      # from a file outside the project instead.
      $tokenFile = Join-Path $env:USERPROFILE ".config\opencode\.secrets\github-pat"
      Add-Todo "Save a GitHub personal access token in $tokenFile, then run setup again"
      continue
    }
    if ($NonInteractive) {
      Add-Todo "Sign in to the $server MCP server in OpenCode: run 'opencode mcp auth $server'"
      continue
    }
    Write-Info "Signing in to $server (a browser opens)..."
    opencode mcp auth $server
    Write-Ok "MCP server $server"
  }
}

function Connect-Claude {
  if (-not (Test-Command "claude")) {
    Add-Todo "Install Claude Code, run it once in this folder and approve the project's MCP servers"
    return
  }
  $list = (claude mcp list 2>&1 | ForEach-Object { "$_" }) -join "`n"
  $pending = @("github", "icons8", "watermelon", "context7" | Where-Object { $list -match "(?im)$([regex]::Escape($_)).*pending approval" })
  if ($pending.Count -gt 0 -or $list -match "needs authentication") {
    Add-Todo "In Claude Code: run 'claude' in this folder, approve the project's MCP servers when asked, then type /mcp and sign in to GitHub and Icons8"
  } else {
    Write-Ok "MCP servers approved and connected"
  }
}

function Invoke-AgentPhase($state) {
  $agentName = Resolve-Agent $state
  if (-not $agentName) {
    Add-Todo "Run setup again with -Agent opencode or -Agent claude to connect your coding agent"
    return
  }
  if ($state.agent -ne $agentName) { $state.agent = $agentName; Save-State $state }
  $agents = if ($agentName -eq "both") { @("opencode", "claude") } else { @($agentName) }

  # Impeccable is installed once; the MCP sign-in status is checked on every run.
  if (-not (Test-Done $state "agent")) {
    foreach ($name in $agents) {
      Write-Info "Installing Impeccable for $name..."
      $code = Invoke-Quiet "bunx impeccable install --providers=$name --scope=project -y" "impeccable-$name.log"
      if ($code -eq 0) { Write-Ok "Impeccable installed for $name" }
      else { Show-Log "impeccable-$name.log"; Add-Todo "Install Impeccable for ${name}: run 'bunx impeccable install --providers=$name --scope=project'" }
    }
  }

  foreach ($name in $agents) {
    if ($name -eq "opencode") { Connect-Opencode }
    if ($name -eq "claude") { Connect-Claude }
  }

  Complete-Phase $state "agent"
}

# ---------------------------------------------------------------------------
# Phase 6: verify
# ---------------------------------------------------------------------------

function Start-DevServer([string]$logName, [string[]]$arguments) {
  New-Item -ItemType Directory -Force $script:LogDir | Out-Null
  $process = Start-Process -FilePath "bun" -ArgumentList $arguments -WorkingDirectory $script:Root `
    -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $script:LogDir "$logName.log") -RedirectStandardError (Join-Path $script:LogDir "$logName.err.log")
  return $process.Id
}

function Stop-DevServers($state) {
  foreach ($processId in @($state.devPids)) {
    if (Get-Process -Id $processId -ErrorAction SilentlyContinue) {
      cmd /c "taskkill /PID $processId /T /F >nul 2>&1"
      Write-Ok "Stopped dev server (process $processId)"
    }
  }
  $state.devPids = @()
  Save-State $state
}

function Invoke-VerifyPhase($state) {
  if (Test-Done $state "verify") { Write-Ok "already done"; return }
  $ports = Get-Ports
  $apiUrl = "http://localhost:$($ports.PORT)"
  $webUrl = "http://localhost:$($ports.WEB_PORT)"

  Write-Info "Type-checking..."
  if ((Invoke-Quiet "bun run typecheck" "typecheck.log") -ne 0) { Show-Log "typecheck.log"; Stop-Setup "Type-checking found errors." }
  Write-Ok "Type-check passed"

  Write-Info "Running tests..."
  if ((Invoke-Quiet "bun run test" "test.log") -ne 0) { Show-Log "test.log"; Stop-Setup "Tests failed." }
  Write-Ok "Tests passed"

  Write-Info "Scanning for vulnerabilities and insecure code..."
  $code = Invoke-Quiet "bun run scan" "scan.log"
  if ($code -eq 0) {
    Write-Ok "No security findings"
  } else {
    Show-Log "scan.log" 25
    Add-Todo "Review the security scan findings in .setup-logs\scan.log"
  }

  if (-not (Test-Url "$apiUrl/api/health")) {
    Write-Info "Starting the API server..."
    $state.devPids = @($state.devPids) + (Start-DevServer "api" @("server/index.ts"))
    Save-State $state
    if (-not (Wait-Until { Test-Url "$apiUrl/api/health" } 60)) {
      Show-Log "api.err.log"
      Stop-Setup "The API server did not start."
    }
  }
  Write-Ok "API server answers at $apiUrl/api/health"

  if (-not (Test-Url $webUrl)) {
    Write-Info "Starting the web dev server..."
    $state.devPids = @($state.devPids) + (Start-DevServer "web" @("run", "dev:web"))
    Save-State $state
    if (-not (Wait-Until { Test-Url $webUrl } 60)) {
      Show-Log "web.log"
      Stop-Setup "The web dev server did not start."
    }
  }
  Write-Ok "Web app answers at $webUrl"
  Write-Info "Dev servers keep running. Stop them later with: .\setup.ps1 -StopDev"

  if (-not $NoBrowser) {
    Start-Process $webUrl
    Write-Ok "Smoke page opened in your browser"
  }

  Complete-Phase $state "verify"
}

# ---------------------------------------------------------------------------
# Status
# ---------------------------------------------------------------------------

function Show-Status($state) {
  Write-Title "Setup status"
  $number = 0
  foreach ($name in $script:PhaseNames.Keys) {
    $number++
    $mark = if (Test-Done $state $name) { "x" } else { " " }
    Write-Host ("  [{0}] Phase {1}: {2}" -f $mark, $number, $script:PhaseNames[$name])
  }

  $left = New-Object System.Collections.ArrayList
  if (Test-Done $state "settings") {
    $hasKey = [bool](Read-EnvValue "ANTHROPIC_API_KEY") -or [bool][Environment]::GetEnvironmentVariable("ANTHROPIC_API_KEY", "User")
    if (-not $hasKey) { [void]$left.Add("Add your model key to .env as ANTHROPIC_API_KEY") }
  }
  if ((-not $SkipGithub) -and -not (Test-Done $state "github")) {
    [void]$left.Add("Connect GitHub: run setup again (it creates the repository and turns on code scanning)")
  }
  if (-not (Test-Done $state "agent")) {
    [void]$left.Add("Connect your coding agent: run setup again")
  }
  if (@($state.devPids | Where-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue }).Count -gt 0) {
    Write-Host ""
    Write-Host "  Dev servers are running. Stop them with: .\setup.ps1 -StopDev"
  }

  Write-Host ""
  if ($left.Count -eq 0) {
    Write-Host "  Nothing left to do." -ForegroundColor Green
  } else {
    Write-Host "  Left for you:" -ForegroundColor Yellow
    foreach ($item in $left) { Write-Host "    - $item" }
  }
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

if (-not (Test-Path $script:LogDir)) { New-Item -ItemType Directory $script:LogDir | Out-Null }

if ($Reset) {
  if (Test-Path $script:StatePath) { Remove-Item $script:StatePath }
  Write-Host "Saved progress cleared. Your .env file is kept."
  return
}

$state = Load-State

if ($Status) { Show-Status $state; return }

if ($StopDev) { Stop-DevServers $state; return }

# Tools installed by an earlier run may not be on this session's PATH yet.
Refresh-Path

Write-Host ""
Write-Host "Vibe Code Boilerplate setup" -ForegroundColor White
Write-Host "Run this again at any time; it continues where it stopped."

$number = 0
foreach ($name in $script:PhaseNames.Keys) {
  $number++
  Enter-Phase $number $script:PhaseNames[$name]
  switch ($name) {
    "tools" { Invoke-ToolsPhase $state }
    "install" { Invoke-InstallPhase $state }
    "settings" { Invoke-SettingsPhase $state }
    "github" { Invoke-GithubPhase $state }
    "agent" { Invoke-AgentPhase $state }
    "verify" { Invoke-VerifyPhase $state }
  }
}

Write-Host ""
$incomplete = @($script:PhaseNames.Keys | Where-Object { -not (Test-Done $state $_) })
if ($incomplete.Count -eq 0) {
  Write-Host "Setup complete." -ForegroundColor Green
} elseif ($SkipGithub -and $incomplete.Count -eq 1 -and $incomplete[0] -eq "github") {
  Write-Host "Setup finished. The GitHub step was skipped." -ForegroundColor Green
} else {
  Write-Host "Setup paused." -ForegroundColor Yellow
}
Show-Todo
