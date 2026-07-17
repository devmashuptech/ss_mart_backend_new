@echo off
REM Deployment Build Script for Windows
REM Run this script before deploying to shared hosting

echo.
echo Starting production build...
echo.

REM Check if npm is installed
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo Error: npm is not installed
    echo Please install Node.js and npm first
    pause
    exit /b 1
)

REM Install dependencies if needed
if not exist "node_modules" (
    echo Installing npm dependencies...
    call npm install
)

REM Build production assets
echo Building production assets...
call npm run build

REM Check if build was successful
if not exist "public\build" (
    echo Build failed - public\build directory not created
    pause
    exit /b 1
)

echo.
echo Build completed successfully!
echo.
echo Built files are in: public\build
echo.
echo Next steps:
echo 1. git add public/build
echo 2. git commit -m "Build production assets"
echo 3. git push origin main
echo 4. Deploy to your server (git pull or FTP upload)
echo 5. Visit https://yourdomain.com/setup.php
echo.
echo See DEPLOYMENT_GUIDE.md for detailed instructions
echo.
pause
