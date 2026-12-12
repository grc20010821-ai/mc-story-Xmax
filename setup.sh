#!/usr/bin/env bash
set -euo pipefail

echo "🚀 [1/3] Installing Node.js 3D Engine dependencies (Three.js)..."
npm install

echo "🐍 [2/3] Installing Python TTS, DSP & Headless Render packages..."
python3 -m pip install -r requirements.txt

if ! command -v google-chrome >/dev/null 2>&1 && ! command -v chromium >/dev/null 2>&1 && [ ! -d "/Applications/Google Chrome.app" ]; then
  echo "🌐 Installing Playwright Chromium browser..."
  python3 -m playwright install chromium
fi

echo "🎬 [3/3] Checking FFmpeg..."
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "⚠️  FFmpeg not found on PATH. Install it via:"
  echo "    macOS:   brew install ffmpeg"
  echo "    Ubuntu:  sudo apt-get update && sudo apt-get install -y ffmpeg fonts-noto-cjk"
  echo "    Windows: winget install Gyan.FFmpeg"
else
  ffmpeg -version | head -n 1
fi

echo "✅ Setup complete! Try:"
echo "   python3 matrix.py studio --port 8765"
echo "   python3 matrix.py fission --story stories/spike_steering_paradox.json --channels us_paradox_main,cn_kexue_qitan"
