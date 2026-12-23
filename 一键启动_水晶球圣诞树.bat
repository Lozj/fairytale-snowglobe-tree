@echo off
chcp 65001 >nul
title 冬日水晶球童话 · 3D 交互圣诞树启动器
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel%==0 (
  node "%~dp0scripts\launcher-server.mjs"
  pause
  exit /b
)

echo 未检测到 Node.js，正在直接打开离线单文件版本...
start "" "%~dp0冬日水晶球童话圣诞树.html"
