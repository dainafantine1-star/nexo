@echo off
cd /d "%~dp0"
if exist "%~dp0.data\ACESSOS-LOCAIS.txt" goto abrir
node --env-file-if-exists=.env scripts\initialize.mjs
if errorlevel 1 goto erro
:abrir
start "" notepad.exe "%~dp0.data\ACESSOS-LOCAIS.txt"
exit /b 0
:erro
pause
