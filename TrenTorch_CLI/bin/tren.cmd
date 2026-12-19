@echo off
setlocal

rem Windows launcher for the tren CLI.
rem Interpreter choice, first match wins:
rem   1. an already activated virtual environment (plain "python" is then right)
rem   2. .venv in the folder above this script
rem   3. .venv two folders above this script
rem   4. whatever "python" is on PATH

set "HERE=%~dp0"
set "PY=python"

if defined VIRTUAL_ENV goto launch
if exist "%HERE%..\.venv\Scripts\python.exe" goto near_venv
if exist "%HERE%..\..\.venv\Scripts\python.exe" goto far_venv
goto launch

:near_venv
set "PY=%HERE%..\.venv\Scripts\python.exe"
goto launch

:far_venv
set "PY=%HERE%..\..\.venv\Scripts\python.exe"
goto launch

:launch
"%PY%" "%HERE%tren" %*
exit /b %ERRORLEVEL%
