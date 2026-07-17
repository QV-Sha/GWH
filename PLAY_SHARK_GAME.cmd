@echo off
set "GAME_FILE=%~dp0shark-game.html"
if not exist "%GAME_FILE%" (
  echo Cannot find shark-game.html
  pause
  exit /b 1
)

if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
  start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" "%GAME_FILE%"
  exit /b 0
)

if exist "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" (
  start "" "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" "%GAME_FILE%"
  exit /b 0
)

start "" "%GAME_FILE%"
