
$ErrorActionPreference = "Stop"

Write-Host "Running unit and integration tests..."
$unit = Start-Process pnpm -ArgumentList "test" -NoNewWindow -PassThru

Write-Host "Running ZK circuit and proof tests..."
$zk = Start-Process pnpm -ArgumentList "test:zk" -NoNewWindow -PassThru

# Wait for both concurrent processes
$unit.WaitForExit()
$zk.WaitForExit()

if ($unit.ExitCode -ne 0 -or $zk.ExitCode -ne 0) {
    Write-Error "Unit or ZK tests failed."
    exit 1
}

Write-Host "Running smart contract and verifier tests on local Hardhat network..."
pnpm test:chain
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Running end-to-end tests with real proofs and smart contracts..."
pnpm test:e2e
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Running complete CLI flow (node, circuits, contracts, and CLI commands)..."
pnpm test:cli-full-flow:auto
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`nAll test suites passed." -ForegroundColor Green
