@echo off
setlocal EnableExtensions
rem Compila PlacaSegura.exe en la raiz del proyecto a partir de PlacaSegura.cs.
rem Usa el compilador de C# que trae Windows (.NET Framework 4): no hay que instalar nada.

cd /d "%~dp0"

set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
    echo [ERROR] No se encontro el compilador de C# de .NET Framework 4.
    goto :fin
)

"%CSC%" /nologo /target:exe /optimize+ /platform:anycpu /win32icon:PlacaSegura.ico /out:..\PlacaSegura.exe PlacaSegura.cs
if errorlevel 1 (
    echo [ERROR] No se pudo compilar PlacaSegura.exe.
    goto :fin
)
echo PlacaSegura.exe se genero en la raiz del proyecto.

:fin
echo.
pause
