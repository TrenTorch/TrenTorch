# Repo-root shortcut: hands everything to the real launcher in TrenTorch_CLI\bin.
$ErrorActionPreference = "Stop"

& (Join-Path $PSScriptRoot "..\TrenTorch_CLI\bin\tren.ps1") @args

if ($null -eq $LASTEXITCODE) { exit 0 }
exit $LASTEXITCODE
