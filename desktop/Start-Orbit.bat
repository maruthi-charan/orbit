@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (python orbit.py) else (py -3 orbit.py)
if errorlevel 1 pause
