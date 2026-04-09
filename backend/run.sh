#!/bin/bash

# InstruNet Backend Startup Script
# This script sets up the environment and runs the FastAPI backend server

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "🎵 InstruNet Backend Startup"
echo "================================"

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Error: Python 3 is not installed"
    exit 1
fi

echo "✓ Python found: $(python3 --version)"

# Check if venv exists, create if not
if [ ! -d "venv" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
echo "🔌 Activating virtual environment..."
source venv/bin/activate

# Install requirements if needed
if [ ! -f "venv/bin/uvicorn" ]; then
    echo "📥 Installing dependencies..."
    pip install -q -r requirements.txt
fi

echo "✓ Environment ready"
echo ""
echo "🚀 Starting InstruNet Backend..."
echo "   API Docs: http://localhost:8000/api/docs"
echo "   ReDoc: http://localhost:8000/api/redoc"
echo ""

# Run the backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
