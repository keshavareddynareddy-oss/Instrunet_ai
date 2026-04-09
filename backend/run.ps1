#!/usr/bin/env pwsh

# InstruNet Backend Startup Script (PowerShell)
# This script sets up the environment and runs the FastAPI backend server

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

Write-Host "🎵 InstruNet Backend Startup" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan

# Check if Python is installed
$pythonCmd = Get-Command python3 -ErrorAction SilentlyContinue
if (-not $pythonCmd) {
    $pythonCmd = Get-Command python -ErrorAction SilentlyContinue
}

if (-not $pythonCmd) {
    Write-Host "❌ Error: Python is not installed" -ForegroundColor Red
    exit 1
}

Write-Host "✓ Python found: $((python --version) 2>&1)" -ForegroundColor Green

# Check if venv exists, create if not
if (-not (Test-Path "venv")) {
    Write-Host "📦 Creating virtual environment..." -ForegroundColor Yellow
    python -m venv venv
}

# Activate virtual environment
Write-Host "🔌 Activating virtual environment..." -ForegroundColor Yellow
& ".\venv\Scripts\Activate.ps1"

# Install requirements if needed
if (-not (Test-Path "venv\Scripts\uvicorn.exe")) {
    Write-Host "📥 Installing dependencies..." -ForegroundColor Yellow
    pip install -q -r requirements.txt
}

Write-Host "✓ Environment ready" -ForegroundColor Green
Write-Host ""
Write-Host "🚀 Starting InstruNet Backend..." -ForegroundColor Cyan
Write-Host "   API Docs: http://localhost:8000/api/docs"
Write-Host "   ReDoc: http://localhost:8000/api/redoc"
Write-Host ""

# Run the backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
