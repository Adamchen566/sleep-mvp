@echo off
chcp 65001 >nul
cd /d "%~dp0"
python tools\build_content_overview.py
python tools\sound_review\server.py %*
if errorlevel 1 pause
