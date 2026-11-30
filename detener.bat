@echo off
setlocal EnableExtensions
title PlacaSegura
rem Detiene PlacaSegura: doble clic en este archivo.
rem Los datos de la base se conservan en el volumen de Docker; iniciar.bat los vuelve a usar.

cd /d "%~dp0"

where docker >nul 2>&1
if errorlevel 1 (
    echo [ERROR] No se encontro Docker.
    goto :fin
)

docker compose down
if errorlevel 1 (
    echo.
    echo [ERROR] No se pudo detener. Revise que Docker Desktop este abierto.
    goto :fin
)

echo.
echo PlacaSegura se detuvo. Los datos se conservan: para volver a usarlo, ejecute iniciar.bat.

:fin
echo.
pause
