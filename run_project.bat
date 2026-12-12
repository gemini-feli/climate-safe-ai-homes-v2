@echo off
title ClimateSafe AI Homes - Starter
echo ========================================================
echo   Starting ClimateSafe AI Homes & ResQMap System
echo ========================================================
echo.

echo [1/4] Launching Spring Boot Weather Backend (Port 8080)...
start "Spring Boot Weather Backend (Port 8080)" cmd /k "cd /d %~dp0 && java -jar backend\target\backend-0.0.1-SNAPSHOT.jar"

echo [2/4] Launching Flask AI Backend (Port 5000)...
start "Flask AI Backend (Port 5000)" cmd /k "cd /d %~dp0backend\python_service && venv\Scripts\activate && python app.py"

echo [3/4] Launching ClimaNest RAG AI Backend (Port 8000)...
start "ClimaNest RAG AI Backend (Port 8000)" cmd /k "cd /d %~dp0rag-chatbot && call venv\Scripts\activate && (if not exist chroma_db python ingest.py) && uvicorn api:app --host 127.0.0.1 --port 8000"

echo [4/4] Launching Frontend Web Server (Port 5500)...
start "Frontend Web Server (Port 5500)" cmd /k "cd /d %~dp0frontend && python server.py"

timeout /t 4 >nul
echo.
echo Opening Application in your default browser...
start http://localhost:5500/

echo.
echo ========================================================
echo   All Services are Running:
echo   - Home / Landing:   http://localhost:5500/
echo   - User Dashboard:   http://localhost:5500/dashboard
echo   - Rescue Buddy RAG: http://localhost:5500/rag-chat/index.html
echo   - SafeScore Quiz:   http://localhost:5500/safety-boost
echo   - Evacuation Map:   http://localhost:5500/map.html
echo   - Flask AI API:     http://127.0.0.1:5000/health
echo   - RAG Chatbot API:  http://127.0.0.1:8000/api/health
echo   - Weather API:      http://localhost:8080/api/weather/test
echo ========================================================
echo Keep the opened command prompt windows running while using the app.
echo.
pause
