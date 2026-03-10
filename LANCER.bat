@echo off
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js n'est pas installe.
  echo Telecharge-le sur https://nodejs.org puis relance ce fichier.
  pause
  exit
)
if not exist node_modules (
  echo Installation en cours...
  npm install
)
npm start
