<#
.SYNOPSIS
Downloads and runs the LanShare portable executable seamlessly.

.DESCRIPTION
This bootstrapper script allows you to run LanShare from a single PowerShell command.
It downloads the portable executable to your temporary folder and launches it.

.EXAMPLE
irm https://raw.githubusercontent.com/aswathraj01/Lan-share/main/run.ps1 | iex

.EXAMPLE
.\run.ps1 "C:\path\to\my_file.mp4"
#>

param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$AppArgs
)

# Force TLS 1.2 for GitHub downloads (Fixes "connection was closed unexpectedly" errors)
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# By default, pointing to a GitHub release or raw file on the main branch
$exeUrl = "https://github.com/aswathraj01/Lan-share/releases/latest/download/LanShare.exe"

$tempDir = Join-Path $env:TEMP "LanShareApp"
$exePath = Join-Path $tempDir "LanShare.exe"

# Create temp dir if it doesn't exist
if (-not (Test-Path $tempDir)) {
    New-Item -ItemType Directory -Force -Path $tempDir | Out-Null
}

Write-Host "Starting LanShare..." -ForegroundColor Cyan

# Download the exe if it doesn't exist or we want to force update
# For a production script, you might want to check versions or hashes.
if (-not (Test-Path $exePath)) {
    Write-Host "Downloading LanShare portable executable (this only happens once)..." -ForegroundColor Yellow
    try {
        Invoke-WebRequest -Uri $exeUrl -OutFile $exePath -UseBasicParsing
    } catch {
        Write-Error "Failed to download LanShare from $exeUrl. Please make sure the URL is correct and hosted properly."
        exit 1
    }
}

# Run the executable, passing any arguments (like a file path)
Write-Host "Launching app..." -ForegroundColor Green
if ($AppArgs) {
    Start-Process -FilePath $exePath -ArgumentList $AppArgs -NoNewWindow
} else {
    Start-Process -FilePath $exePath -NoNewWindow
}
