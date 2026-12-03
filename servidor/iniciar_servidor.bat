@echo off
setlocal EnableExtensions
title SIGAL - Servidor local
cd /d "%~dp0.."

set "PORT=8080"
set "PY="

where py >nul 2>nul && set "PY=py"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY if exist "%LOCALAPPDATA%\Python\bin\python.exe" set "PY=%LOCALAPPDATA%\Python\bin\python.exe"

if not defined PY (
  echo.
  echo No se encontro Python. Instala Python 3 desde https://www.python.org/downloads/windows/
  echo y vuelve a ejecutar este archivo.
  echo.
  pause
  exit /b 1
)

echo.
echo ============================================================
echo  SIGAL - Sistema Integral de Gestion y Asignacion de Laboratorios
echo ============================================================
echo  Carpeta: %CD%
echo  Puerto:  %PORT%
echo.
echo  En este equipo:  http://127.0.0.1:%PORT%
echo  En la red local: http://IP_DEL_SERVIDOR:%PORT%  (ver ipconfig)
echo.
echo  Para detener el servidor presiona Ctrl+C.
echo ============================================================
echo.

"%PY%" -m http.server %PORT% --bind 0.0.0.0
