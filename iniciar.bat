@echo off
setlocal EnableExtensions
title PlacaSegura
rem Levanta PlacaSegura completo con Docker: doble clic en este archivo.
rem Revisa que Docker este abierto, construye las imagenes, espera a que todo
rem este listo y abre la aplicacion en el navegador. Los datos se conservan.

cd /d "%~dp0"

echo.
echo  ==========================================
echo    PlacaSegura - inicio con Docker
echo  ==========================================
echo.

where docker >nul 2>&1
if errorlevel 1 (
    echo [ERROR] No se encontro Docker. Instale Docker Desktop:
    echo         https://www.docker.com/products/docker-desktop/
    goto :fallo
)

docker info >nul 2>&1
if not errorlevel 1 goto :docker_listo

if not exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" (
    echo [ERROR] Docker no esta corriendo. Abra Docker Desktop y vuelva a ejecutar este archivo.
    goto :fallo
)
echo Docker Desktop no esta abierto. Abriendolo...
start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
set /a intentos=0

:esperar_docker
ping -n 6 127.0.0.1 >nul
docker info >nul 2>&1
if not errorlevel 1 goto :docker_listo
set /a intentos+=1
if %intentos% geq 36 (
    echo [ERROR] Docker no respondio en 3 minutos. Revise Docker Desktop y vuelva a intentar.
    goto :fallo
)
echo   Esperando a que Docker Desktop termine de arrancar...
goto :esperar_docker

:docker_listo
rem Puerto de la aplicacion: el de la variable PUERTO, el del .env o 8080.
if defined PUERTO goto :puerto_listo
set "PUERTO=8080"
if exist ".env" for /f "usebackq eol=# tokens=1,* delims==" %%a in (".env") do if /i "%%a"=="PUERTO" if not "%%b"=="" set "PUERTO=%%b"
:puerto_listo

echo Construyendo y levantando los contenedores: base de datos, backend,
echo programador de tareas y frontend. La primera vez tarda varios minutos
echo porque descarga imagenes, instala dependencias y compila Angular.
echo.
docker compose up -d --build --wait --wait-timeout 300
if errorlevel 1 (
    echo.
    echo [ERROR] Algun contenedor no quedo listo. Revise los registros con:
    echo         docker compose logs backend
    goto :fallo
)

echo.
echo  ==========================================
echo    PlacaSegura esta listo
echo  ==========================================
echo.
echo    Aplicacion:  http://localhost:%PUERTO%
echo    Swagger:     http://localhost:%PUERTO%/docs
echo.
echo    Usuarios de prueba, si no se cambiaron en el .env:
echo      Administrador:  admin@placasegura.test     /  Cambiar123!
echo      Operador:       operador@placasegura.test  /  Operador123!
echo.
echo    Para detenerlo: doble clic en detener.bat. Los datos se conservan.
echo.
start "" "http://localhost:%PUERTO%"
pause
exit /b 0

:fallo
echo.
pause
exit /b 1
