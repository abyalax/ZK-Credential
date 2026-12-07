#!/usr/bin/env pwsh
# Full flow CLI test script with automated setup
# Usage: pwsh -File scripts/run-cli-full-flow-auto.ps1

$ErrorActionPreference = "Stop"

$VERIFIER = "verifier-full-flow"
$STUDENT_NUMBER = "2210001"
$NAME = "Full Flow Test Student"
$DEGREE = "S1 Teknik Komputer"
$GRADUATION_DATE = "2026-08-01"
$GPA = "3.75"
$THRESHOLD = "3.50"

Write-Host "Starting Full Flow CLI Test with Automated Setup" -ForegroundColor Cyan
Write-Host ""

# Track state variables
$credentialId = ""
$challengeValue = ""
$proofFile = ""

# Helper function to run CLI command
function Run-Cli {
    param(
        [Parameter(ValueFromRemainingArguments)]
        [string[]]$cliArgs
    )

    Write-Host "Running: pnpm cli $($cliArgs -join ' ')" -ForegroundColor Yellow
    $output = & pnpm cli @cliArgs
    $exitCode = $LASTEXITCODE

    if ($exitCode -eq 0) {
        Write-Host "✓ Success (exit code: $exitCode)" -ForegroundColor Green
        if ($output) {
            Write-Host $output
        }
    } else {
        Write-Host "✗ Failed (exit code: $exitCode)" -ForegroundColor Red
        Write-Host $output
        exit $exitCode
    }
    Write-Host ""

    # Filter out warnings and non-JSON output
    $filteredOutput = $output | Where-Object {
        $_ -notmatch "DEPRECATED" -and
        $_ -notmatch "ExperimentalWarning" -and
        $_ -notmatch "^\(node:" -and
        $_ -notmatch "Use `node --trace-warnings"
    } | Out-String

    $result = $filteredOutput.Trim()

    # If result is empty or doesn't look like JSON, return the original output without filtering
    if ([string]::IsNullOrWhiteSpace($result) -or -not ($result -match '^\{' -or $result -match '^\[')) {
        return ($output | Out-String).Trim()
    }

    return $result
}

# Stop any existing hardhat node to avoid port conflicts
Write-Host "Stopping any existing hardhat node..." -ForegroundColor Cyan
& pnpm chain:node:stop
# Ignore exit code since the node might not be running
Write-Host ""

# Start hardhat node in background using detached process
Write-Host "Starting Hardhat node in background..." -ForegroundColor Cyan
$nodeProcess = Start-Process -FilePath "pwsh" -ArgumentList "-Command", "pnpm chain:node" -WindowStyle Hidden -PassThru -RedirectStandardOutput "$env:TEMP\hardhat-node.log" -RedirectStandardError "$env:TEMP\hardhat-node-error.log"
Write-Host "Hardhat node started with PID $($nodeProcess.Id)" -ForegroundColor Green

# Save PID for cleanup
$nodeProcess.Id | Out-File -FilePath ".chain-node.pid" -Encoding utf8
Write-Host ""

# Wait for node to be ready
Write-Host "Waiting for node to start..." -ForegroundColor Cyan
Start-Sleep -Seconds 5
Write-Host ""

# Run ZK setup
Write-Host "Running ZK setup..." -ForegroundColor Cyan
& pnpm setup:zk full
if ($LASTEXITCODE -ne 0) {
    Write-Host "ZK setup failed" -ForegroundColor Red
    exit $LASTEXITCODE
}
Write-Host ""

# Sync verifier contracts
Write-Host "Syncing verifier contracts..." -ForegroundColor Cyan
& pnpm chain:sync
if ($LASTEXITCODE -ne 0) {
    Write-Host "Sync failed" -ForegroundColor Red
    exit $LASTEXITCODE
}
Write-Host ""

# Build contracts
Write-Host "Building contracts..." -ForegroundColor Cyan
& pnpm chain:build
if ($LASTEXITCODE -ne 0) {
    Write-Host "Build failed" -ForegroundColor Red
    exit $LASTEXITCODE
}
Write-Host ""

# Generate issuer key
Write-Host "Generating issuer key..." -ForegroundColor Cyan
& pnpm generate:issuer-key
if ($LASTEXITCODE -ne 0) {
    Write-Host "Issuer key generation failed" -ForegroundColor Red
    exit $LASTEXITCODE
}
Write-Host ""

# Deploy contracts
Write-Host "Deploying contracts..." -ForegroundColor Cyan
& pnpm chain:deploy
if ($LASTEXITCODE -ne 0) {
    Write-Host "Deploy failed" -ForegroundColor Red
    exit $LASTEXITCODE
}
Write-Host ""

Write-Host "Setup Complete" -ForegroundColor Green
Write-Host ""

# 1. Generate holder key pair
Write-Host "Step 1: Generate holder key pair" -ForegroundColor Cyan
Run-Cli "keygen"

# 2. Register issuer on-chain
Write-Host "Step 2: Register issuer on-chain" -ForegroundColor Cyan
$output = Run-Cli "register-issuer"

# 3. Issue a credential
Write-Host "Step 3: Issue a credential" -ForegroundColor Cyan
$output = Run-Cli `
    "issue" `
    "--student-number=$STUDENT_NUMBER" `
    "--name=$NAME" `
    "--degree=$DEGREE" `
    "--graduation-date=$GRADUATION_DATE" `
    "--gpa=$GPA"
# Extract credentialId from JSON output
try {
    $json = $output | ConvertFrom-Json
    $credentialId = $json.credentialId
    Write-Host "Credential ID: $credentialId" -ForegroundColor Cyan
    Write-Host ""
} catch {
    Write-Host "✗ Failed to parse JSON output from issue command" -ForegroundColor Red
    Write-Host "Output was: $output" -ForegroundColor Red
    exit 1
}

# 4. Show issuer info
Write-Host "Step 4: Show issuer info" -ForegroundColor Cyan
Run-Cli "issuer-info"

# 5. List credentials
Write-Host "Step 5: List credentials" -ForegroundColor Cyan
Run-Cli "credentials" "--mine"

# 6. Issue a challenge
Write-Host "Step 6: Issue a challenge" -ForegroundColor Cyan
$output = Run-Cli "challenge" "--verifier-id=$VERIFIER"
# Extract challenge value from JSON output
try {
    $json = $output | ConvertFrom-Json
    $challengeValue = $json.value
    Write-Host "Challenge value: $challengeValue" -ForegroundColor Cyan
    Write-Host ""
} catch {
    Write-Host "✗ Failed to parse JSON output from challenge command" -ForegroundColor Red
    Write-Host "Output was: $output" -ForegroundColor Red
    exit 1
}

# 7. List challenges
Write-Host "Step 7: List challenges" -ForegroundColor Cyan
Run-Cli "challenges" "--verifier-id=$VERIFIER"

# 8. Generate a proof
Write-Host "Step 8: Generate a proof" -ForegroundColor Cyan
$output = Run-Cli `
    "prove" `
    "--credential-id=$credentialId" `
    "--challenge=$challengeValue" `
    "--verifier-id=$VERIFIER" `
    "--threshold=$THRESHOLD"
# Extract proof file path from JSON output
try {
    $json = $output | ConvertFrom-Json
    $proofFile = $json.proofFile
    Write-Host "Proof file: $proofFile" -ForegroundColor Cyan
    Write-Host ""
} catch {
    Write-Host "✗ Failed to parse JSON output from prove command" -ForegroundColor Red
    Write-Host "Output was: $output" -ForegroundColor Red
    exit 1
}

# 9. Verify the proof
Write-Host "Step 9: Verify the proof" -ForegroundColor Cyan
Run-Cli `
    "verify" `
    "--proof=$proofFile" `
    "--verifier-id=$VERIFIER" `
    "--threshold=$THRESHOLD"

# 10. Show feature flags
Write-Host "Step 10: Show feature flags" -ForegroundColor Cyan
Run-Cli "features"

# 11. Test replay protection (should fail with exit code 2)
Write-Host "Step 11: Test replay protection (should reject)" -ForegroundColor Cyan
Write-Host "Running: pnpm cli verify --proof=$proofFile --verifier-id=$VERIFIER --threshold=$THRESHOLD" -ForegroundColor Yellow
$output = & pnpm cli verify "--proof=$proofFile" "--verifier-id=$VERIFIER" "--threshold=$THRESHOLD" 2>&1
$exitCode = $LASTEXITCODE

# Filter out warnings for display
$filteredOutput = $output | Where-Object {
    $_ -notmatch "DEPRECATED" -and
    $_ -notmatch "ExperimentalWarning" -and
    $_ -notmatch "^\(node:" -and
    $_ -notmatch "Use `node --trace-warnings"
} | Out-String

if ($exitCode -eq 2) {
    Write-Host "✓ Replay protection working (exit code: $exitCode)" -ForegroundColor Green
    Write-Host $filteredOutput
} else {
    Write-Host "✗ Expected exit code 2, got $exitCode" -ForegroundColor Red
    Write-Host $filteredOutput
    exit 1
}
Write-Host ""

# 12. Test threshold above GPA (should fail)
Write-Host "Step 12: Test threshold above GPA (should reject)" -ForegroundColor Cyan
$output = Run-Cli "challenge" "--verifier-id=$VERIFIER"
try {
    $json = $output | ConvertFrom-Json
    $newChallengeValue = $json.value
} catch {
    Write-Host "✗ Failed to parse JSON output from challenge command" -ForegroundColor Red
    Write-Host "Output was: $output" -ForegroundColor Red
    exit 1
}

Write-Host "Running: pnpm cli prove --credential-id=$credentialId --challenge=$newChallengeValue --verifier-id=$VERIFIER --threshold=3.90" -ForegroundColor Yellow
$output = & pnpm cli prove "--credential-id=$credentialId" "--challenge=$newChallengeValue" "--verifier-id=$VERIFIER" "--threshold=3.90" 2>&1
$exitCode = $LASTEXITCODE

# Filter out warnings for display
$filteredOutput = $output | Where-Object {
    $_ -notmatch "DEPRECATED" -and
    $_ -notmatch "ExperimentalWarning" -and
    $_ -notmatch "^\(node:" -and
    $_ -notmatch "Use `node --trace-warnings"
} | Out-String

if ($exitCode -eq 1) {
    Write-Host "✓ Threshold validation working (exit code: $exitCode)" -ForegroundColor Green
    Write-Host $filteredOutput
} else {
    Write-Host "✗ Expected exit code 1, got $exitCode" -ForegroundColor Red
    Write-Host $filteredOutput
    exit 1
}
Write-Host ""

# Cleanup: Stop the background node
Write-Host "Cleaning up: Stopping background node" -ForegroundColor Cyan
& pnpm chain:node:stop
if ($LASTEXITCODE -ne 0) {
    Write-Host "Warning: Failed to stop background node" -ForegroundColor Yellow
}

Write-Host "Full Flow CLI Test Completed Successfully" -ForegroundColor Green
