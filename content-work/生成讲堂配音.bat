@echo off
chcp 65001 >nul
cd /d "%~dp0"
set PY=%~dp0..\..\tts\.venv\Scripts\python.exe
set VOICE=lectures\voices\甜妹音
if not "%~2"=="" set VOICE=%~2
if "%~1"=="" (
  echo 把讲稿 txt 文件拖到这个图标上，就会自动生成整集配音。
  echo 默认主播：甜妹音。成品在 lectures\audio\讲稿编号\主播\master\ 里。
  pause
  exit /b
)
"%PY%" tools\tts_qwen.py narrate "%~1" --voice "%VOICE%"
pause
