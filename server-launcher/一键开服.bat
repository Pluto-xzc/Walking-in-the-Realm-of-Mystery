@echo off
chcp 65001 >nul
title 行于迷域 · 一键联机开服工具
cd /d "%~dp0"

set "NODE_BIN="
if exist "%~dp0node.exe" (
  set "NODE_BIN=%~dp0node.exe"
) else (
  where node >nul 2>nul
  if %errorlevel%==0 set "NODE_BIN=node"
)

if "%NODE_BIN%"=="" (
  echo [错误] 未检测到 Node.js 环境！
  echo 请安装 Node.js ^(https://nodejs.org/^) 或把便携版 node.exe 放到本目录后重新双击运行。
  pause
  exit /b 1
)

"%NODE_BIN%" "%~dp0launcher.mjs"
pause
