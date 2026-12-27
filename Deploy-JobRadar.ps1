$ErrorActionPreference = "Stop"
Write-Host "=== Job Radar v9.8.2 — AI Multi-CV Job Discovery, Explainable Router & Autofill Suite (100% Free Tier) ===" -ForegroundColor Cyan

$sheetId = Read-Host "Paste your public Gemini_Jobs_Live_Feed Google Sheet ID (or press Enter to configure later in worker/wrangler.toml)"
$bridgeUrl = Read-Host "Paste your deployed Google Apps Script Web App URL (from drive_bridge/Code.gs, or press Enter to configure later)"
$bridgeSecret = Read-Host "Enter the exact BRIDGE_SECRET you set in Apps Script Properties (or press Enter to auto-generate one now)"
if (-not $bridgeSecret) {
  $bridgeSecret = [guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")
  Write-Host "Generated BRIDGE_SECRET (copy this into Apps Script -> Project Settings -> Script Properties):" -ForegroundColor Yellow
  Write-Host "  BRIDGE_SECRET = $bridgeSecret" -ForegroundColor Green
}

Push-Location worker
npx wrangler login
$d1Out = npx wrangler d1 create job-radar-db 2>&1 | Out-String
if ($d1Out -match 'database_id\s*=\s*"([^"]+)"') {
  $dbId = $Matches[1]
  (Get-Content wrangler.toml) -replace 'REPLACE_WITH_D1_ID', $dbId | Set-Content wrangler.toml
}
if ($sheetId) {
  (Get-Content wrangler.toml) -replace 'REPLACE_WITH_PUBLIC_FEED_SHEET_ID', $sheetId | Set-Content wrangler.toml
}
if ($bridgeUrl) {
  (Get-Content wrangler.toml) -replace 'DRIVE_BRIDGE_URL = ""', "DRIVE_BRIDGE_URL = `"$bridgeUrl`"" | Set-Content wrangler.toml
}
npx wrangler d1 execute job-radar-db --remote --file=./schema.sql

$jwtSecret = [guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")
$ingestKey = [guid]::NewGuid().ToString("N")
$jwtSecret | npx wrangler secret put JWT_SECRET
$ingestKey | npx wrangler secret put INGEST_KEY
$bridgeSecret | npx wrangler secret put BRIDGE_SECRET

$invite = Read-Host "Optional: Enter a private INVITE_CODE for registration (leave blank for open rate-limited registration)"
if ($invite) {
  $invite | npx wrangler secret put INVITE_CODE
}

npx wrangler deploy
Pop-Location

npx wrangler pages project create job-radar-web --production-branch=main 2>$null
npx wrangler pages deploy public --project-name=job-radar-web

Write-Host "`n=== DONE! Job Radar v9.8.2 Deployed ===" -ForegroundColor Green
Write-Host "  - Next step: Set ALLOWED_ORIGIN in worker/wrangler.toml to your live Pages URL and re-run 'npx wrangler deploy' inside worker/."
Write-Host "  - Features: 30-CV Explainable Router, Dual-Mode UI (All Jobs + AI Matched), CRM Kanban, Ghost-Job Detector, Pro Chrome Extension v9.8."
