@echo off
echo Starting Smart Internship Tracker...
echo.
echo Starting Server on port 5000...
start "Server" cmd /k "cd server && node index.js"
timeout /t 3 /nobreak >nul
echo.
echo Starting Client on port 3000...
start "Client" cmd /k "cd client && npm start"
echo.
echo Both server and client are starting...
echo Server: http://localhost:5000
echo Client: http://localhost:3000
echo.
pause
