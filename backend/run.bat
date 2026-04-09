@echo off
REM InstruNet Backend Startup Script (Windows Batch)
REM This script sets up the environment and runs the FastAPI backend server

setlocal enabledelayedexpansion

echo 🎵 InstruNet Backend Startup
echo ================================
echo.

python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Error: Python is not installed
    exit /b 1
)

for /f "tokens=*" %%i in ('python --version') do set PYTHON_VERSION=%%i
echo ✓ Python found: %PYTHON_VERSION%
echo.

if not exist "venv" (
    echo 📦 Creating virtual environment...
    python -m venv venv
    echo.
)

echo 🔌 Activating virtual environment...
call venv\Scripts\activate.bat

if not exist "venv\Scripts\uvicorn.exe" (
    echo 📥 Installing dependencies...
    pip install -q -r requirements.txt
    echo.
)

echo ✓ Environment ready
echo.
echo 🚀 Starting InstruNet Backend...
echo    API Docs: http://localhost:8000/api/docs
echo    ReDoc: http://localhost:8000/api/redoc
echo.

uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

pause
