# mc-story-Xmax v2 (A+B Cinema Pipeline) One-Click Windows Setup
# Optimized for Intel i5-14600KF + NVIDIA RTX 3070 Ti (8GB VRAM) + 16GB RAM
$ErrorActionPreference = "Stop"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  mc-story-Xmax v2 | A+B Cinema Shorts Setup (Windows)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

Write-Host "`n[1/4] Installing Node.js 3D & PostProcessing Engine (Three.js + postprocessing)..." -ForegroundColor Yellow
npm install

Write-Host "`n[2/4] Installing Python Audio, TTS & Playwright packages..." -ForegroundColor Yellow
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m playwright install chromium

Write-Host "`n[3/4] Checking Blender 4.x & Baking Stylized 3D GLB Asset Pack..." -ForegroundColor Yellow
$blenderCmd = Get-Command blender -ErrorAction SilentlyContinue
if (-not $blenderCmd) {
    $candidates = @(
        "C:\Program Files\Blender Foundation\Blender 4.3\blender.exe",
        "C:\Program Files\Blender Foundation\Blender 4.2\blender.exe",
        "C:\Program Files\Blender Foundation\Blender 4.1\blender.exe",
        "C:\Program Files\Blender Foundation\Blender 4.0\blender.exe"
    )
    foreach ($c in $candidates) {
        if (Test-Path $c) { $blenderCmd = $c; break }
    }
}
if ($blenderCmd) {
    & $blenderCmd --background --python blender_studio/build_assets.py
} else {
    Write-Host "  Note: Pre-baked GLB assets are already included in assets/glb/." -ForegroundColor Green
    Write-Host "  Optional: install Blender 4.x via 'winget install BlenderFoundation.Blender' to customize 3D models." -ForegroundColor DarkGray
}

Write-Host "`n[4/4] Checking FFmpeg (with NVIDIA NVENC hardware encoding support)..." -ForegroundColor Yellow
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
    Write-Host "  FFmpeg not found. Installing via winget..." -ForegroundColor Yellow
    winget install -e --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
} else {
    ffmpeg -version | Select-Object -First 1
}

Write-Host "`n✅ Setup complete! Double-click 'launch_studio.bat' to open the Web Studio," -ForegroundColor Green
Write-Host "   or run: python matrix.py render --story stories/spike_steering_paradox.json --channel us_paradox_lab --quality pro" -ForegroundColor Green
