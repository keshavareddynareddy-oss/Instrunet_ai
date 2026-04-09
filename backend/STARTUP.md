# InstruNet Backend Startup Guide

Quick start scripts for running the InstruNet backend server.

## Prerequisites

- Python 3.8+ installed and in PATH
- pip package manager

## Running the Backend

### Windows (PowerShell - Recommended)
```powershell
.\run.ps1
```

### Windows (Command Prompt)
```cmd
run.bat
```

### macOS / Linux
```bash
chmod +x run.sh
./run.sh
```

## What the Scripts Do

The startup scripts will automatically:
1. ✓ Check for Python installation
2. 📦 Create a virtual environment (if needed)
3. 🔌 Activate the virtual environment
4. 📥 Install dependencies from `requirements.txt`
5. 🚀 Start the FastAPI server on `http://localhost:8000`

## Accessing the API

Once running, you can access:

- **Interactive API Docs**: http://localhost:8000/api/docs
- **Alternative API Docs (ReDoc)**: http://localhost:8000/api/redoc
- **API Base**: http://localhost:8000/api

## Configuration

The server runs with:
- **Host**: 0.0.0.0 (accessible from any network interface)
- **Port**: 8000
- **Reload**: Enabled (auto-restarts on code changes during development)

To modify these settings, edit the startup script or pass arguments to uvicorn directly.

## Stopping the Server

Press `Ctrl+C` to stop the server gracefully.

## Troubleshooting

### Command not found: python3
- Ensure Python is installed and added to your system PATH
- Try using `python` instead (without the 3)

### Permission denied (run.sh)
```bash
chmod +x run.sh
```

### Module not found errors
Delete the `venv` folder and re-run the script to do a fresh install:
```bash
rm -rf venv   # macOS/Linux
rmdir /s venv # Windows
```

## For Manual Setup

If you prefer to set up manually:

```bash
# Create virtual environment
python -m venv venv

# Activate (Windows)
venv\Scripts\activate

# Activate (macOS/Linux)
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run server
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
