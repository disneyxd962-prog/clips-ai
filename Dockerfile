# Dockerfile para desplegar Clip AI (backend + frontend) en un hosting
# como Render, Railway, Fly.io, etc. Instala todo lo necesario:
# Node.js, Python, ffmpeg y faster-whisper.

FROM node:20-bookworm-slim

# Dependencias del sistema: Python, pip y ffmpeg
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# faster-whisper (se instala con --break-system-packages porque la imagen
# usa Python "gestionado por el sistema")
RUN pip3 install --break-system-packages --no-cache-dir faster-whisper

WORKDIR /app

# Instala dependencias de Node primero (aprovecha la caché de Docker)
COPY backend/package*.json ./backend/
RUN cd backend && npm install --omit=dev

# Copia el resto del proyecto (backend + frontend)
COPY backend ./backend
COPY frontend ./frontend

WORKDIR /app/backend

ENV PORT=3000
EXPOSE 3000

CMD ["node", "server.js"]
