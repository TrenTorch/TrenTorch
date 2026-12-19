# PowerShell launcher for the tren CLI.
$ErrorActionPreference = "Stop"

# Pick the interpreter. An activated venv means plain "python" is correct.
# Otherwise try a .venv one level up, then two levels up, then PATH.
function Get-TrenPython {
    if ($env:VIRTUAL_ENV) {
        return "python"
    }
    foreach ($venvDir in @("..\.venv", "..\..\.venv")) {
        $candidate = Join-Path $PSScriptRoot "$venvDir\Scripts\python.exe"
        if (Test-Path -LiteralPath $candidate) {
            return (Resolve-Path -LiteralPath $candidate).Path
        }
    }
    return "python"
}

& (Get-TrenPython) (Join-Path $PSScriptRoot "tren") @args

# Native commands set $LASTEXITCODE; if nothing ran it stays unset.
if ($null -eq $LASTEXITCODE) { exit 0 }
exit $LASTEXITCODE
