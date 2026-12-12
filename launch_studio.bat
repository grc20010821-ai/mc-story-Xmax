@echo off
title mc-story-Xmax v2 - Cinema Shorts Studio (RTX GPU Accelerated)
cd /d "%~dp0"
echo Starting mc-story-Xmax v2 Cinema Studio at http://localhost:8765 ...
start "" "http://localhost:8765"
python matrix.py studio --port 8765
pause
