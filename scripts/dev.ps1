# Modified in 2026 for Concurrent (@chof64/concurrent)
$ErrorActionPreference = "Stop"

# Ensure node_modules/.bin is in PATH
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$env:PATH = "$ScriptDir\..\node_modules\.bin;$env:PATH"

# Derive CONCURRENT_HOME: stable name for worktrees, temporary dir otherwise
if (-not "$env:CONCURRENT_HOME".Trim()) {
    $GitDir = git rev-parse --git-dir 2>$null
    $GitCommonDir = git rev-parse --git-common-dir 2>$null

    if ($GitDir -and $GitCommonDir -and ($GitDir -ne $GitCommonDir)) {
        # Inside a worktree — derive a stable home from the worktree name
        $WorktreeRoot = git rev-parse --show-toplevel
        $WorktreeName = (Split-Path -Leaf $WorktreeRoot).ToLower() -replace '[^a-z0-9-]', '-' -replace '-+', '-' -replace '^-|-$', ''
        $env:CONCURRENT_HOME = "$env:USERPROFILE\.concurrent-$WorktreeName"
        New-Item -ItemType Directory -Force -Path $env:CONCURRENT_HOME | Out-Null
    } else {
        $env:CONCURRENT_HOME = Join-Path ([System.IO.Path]::GetTempPath()) "concurrent-dev-$([System.Guid]::NewGuid().ToString('N').Substring(0,6))"
        New-Item -ItemType Directory -Force -Path $env:CONCURRENT_HOME | Out-Null
        # Register cleanup on exit
        $TempConcurrentHome = $env:CONCURRENT_HOME
        Register-EngineEvent PowerShell.Exiting -Action {
            Remove-Item -Recurse -Force $TempConcurrentHome -ErrorAction SilentlyContinue
        } | Out-Null
    }
}

# Share speech models with the main install to avoid duplicate downloads
if (-not $env:CONCURRENT_LOCAL_MODELS_DIR) {
    $env:CONCURRENT_LOCAL_MODELS_DIR = "$env:USERPROFILE\.concurrent\models\local-speech"
    New-Item -ItemType Directory -Force -Path $env:CONCURRENT_LOCAL_MODELS_DIR | Out-Null
}

Write-Host @"
======================================================
  Concurrent Dev (Windows)
======================================================
  Home:    $($env:CONCURRENT_HOME)
  Models:  $($env:CONCURRENT_LOCAL_MODELS_DIR)
  Daemon:  localhost:6778
======================================================
"@

# Allow any origin in dev so Electron on random ports all work.
# SECURITY: wildcard CORS is unsafe in production — only acceptable here because
# the daemon binds to localhost and this script is never used for production.
$env:CONCURRENT_CORS_ORIGINS = "*"

# Configure the app to auto-connect to this daemon on localhost
$env:APP_VARIANT = "development"
$env:EXPO_PUBLIC_LOCAL_DAEMON = "localhost:6778"
$env:EXPO_PUBLIC_CONCURRENT_DEV_BUILD_LABEL = (git branch --show-current).Trim()
$env:CONCURRENT_LISTEN = "127.0.0.1:6778"
$env:BROWSER = "none"

# Run both with concurrently
concurrently `
    --names "daemon,metro" `
    --prefix-colors "cyan,magenta" `
    "npm run dev:server:watch" `
    "cd packages/app && npx expo start"
