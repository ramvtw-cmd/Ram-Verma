@echo off
cd /d "%~dp0"
echo Starting Blox Fruits Services Server...
start "BloxFruits-Server" cmd /k node server.js
timeout /t 2 /nobreak >nul
echo Starting Cloudflare Public Tunnel...
"%~dp0tools\cloudflared.exe" tunnel --url http://localhost:3000 --no-autoupdate
