# Clip AI — Clips automáticos de YouTube con IA

Web que pega un enlace de YouTube, transcribe el vídeo, detecta con IA los
mejores momentos y genera clips cortos con subtítulos quemados, listos para
redes sociales.

> ⚠️ **Importante**: descarga y procesa solo vídeos propios, de dominio
> público, o para los que tengas permiso explícito. Respeta siempre los
> Términos de Servicio de YouTube y los derechos de autor.

## Estructura del proyecto

```
clip-ai/
├── backend/           # Servidor Node.js: sirve la web Y la API (API, descarga, transcripción, IA, ffmpeg)
│   ├── server.js
│   ├── services/
│   │   ├── download.js       # Descarga el vídeo con yt-dlp
│   │   ├── transcribe.js     # Llama a transcribe.py (faster-whisper)
│   │   ├── transcribe.py
│   │   ├── highlights.js     # Llama a OpenAI/Anthropic para elegir los mejores momentos
│   │   └── clip.js           # Corta el clip y quema los subtítulos con ffmpeg
│   ├── package.json
│   └── .env.example
└── frontend/          # Web en HTML/CSS/JS puro (servida por el propio backend)
    ├── index.html
    ├── style.css
    └── app.js
```

El servidor Node.js (`backend/server.js`) ahora sirve directamente los
archivos de `frontend/`, así que **solo hace falta arrancar un proceso**:
no necesitas un servidor web aparte para la parte visual.

## 1. Requisitos del servidor

Necesitas instalar estas herramientas en el servidor donde vaya a correr el
backend (un VPS, tu propio PC, etc.):

- **Node.js 18+** (usa `fetch` nativo)
- **Python 3.9+**
- **yt-dlp** (se instala automáticamente vía npm, pero también puedes
  instalar el binario del sistema si prefieres: `pip install yt-dlp`)
- **ffmpeg** instalado y accesible desde la terminal (`ffmpeg -version`)
- **faster-whisper** (Python): `pip install faster-whisper`

En Ubuntu/Debian, por ejemplo:

```bash
sudo apt update
sudo apt install -y python3 python3-pip ffmpeg
pip3 install faster-whisper
```

## 2. Configurar e instalar el backend

```bash
cd backend
cp .env.example .env
```

Edita `.env` y añade **al menos una** clave de IA (para detectar los mejores
momentos):

```
OPENAI_API_KEY=sk-...
# o
ANTHROPIC_API_KEY=sk-ant-...
```

Instala las dependencias y arranca el servidor:

```bash
npm install
npm start
```

Verás:

```
✅ Clip-AI escuchando en http://localhost:3000
   Abre esa URL en el navegador para usar la web.
```

## 3. Usar la web

Abre `http://localhost:3000` (o la IP/dominio de tu servidor con ese puerto)
en el navegador. Ahí mismo verás la página para pegar el enlace de YouTube:
el propio servidor Node.js sirve el HTML/CSS/JS del frontend, así que no
hace falta configurar nada más ni tocar la constante `API_BASE_URL` de
`frontend/app.js` (ya apunta al mismo servidor).

Si en tu servidor pones Nginx/Apache delante como proxy inverso hacia el
puerto 3000 (por ejemplo para usar HTTPS con tu dominio), todo seguirá
funcionando igual, ya que la web y la API viven en el mismo origen.

## 4. Desplegarlo gratis en internet (para no arrancarlo en tu PC)

Con esto la web queda encendida en internet 24/7 y la usas desde cualquier
dispositivo sin tener tu ordenador abierto. Usamos **Render** (tiene plan
gratuito) y el `Dockerfile` que ya incluye el proyecto, que instala
automáticamente Node, Python, ffmpeg y faster-whisper.

1. Crea una cuenta gratuita en [render.com](https://render.com).
2. Sube este proyecto a un repositorio de GitHub (puedes arrastrar la
   carpeta descomprimida a un repo nuevo desde github.com, o usar `git`).
3. En Render, pulsa **New +** → **Web Service** y conecta ese repositorio.
4. Render detectará el `Dockerfile` automáticamente. Deja el **Environment**
   como "Docker".
5. En la pestaña **Environment Variables**, añade:
   - `OPENAI_API_KEY` o `ANTHROPIC_API_KEY` (tu clave de IA)
   - `WHISPER_MODEL` = `base` (o `tiny` si quieres que vaya más rápido en el
     plan gratuito, que tiene poca RAM/CPU)
6. Elige el plan **Free** y pulsa **Create Web Service**.
7. Cuando termine el despliegue (puede tardar varios minutos la primera
   vez), Render te dará una URL pública, algo como
   `https://clip-ai.onrender.com`. Esa es tu web: ábrela desde cualquier
   navegador, sin tocar tu PC.

**Limitaciones a tener en cuenta en el plan gratuito de Render:**
- El servidor "se duerme" tras unos minutos sin uso, y tarda unos segundos
  en despertar en la siguiente visita.
- Tiene poca RAM/CPU, así que transcribir vídeos largos con `faster-whisper`
  puede ser lento; usa `WHISPER_MODEL=tiny` si da problemas.
- El almacenamiento no es permanente: los clips generados pueden borrarse
  si el servicio se reinicia. Para un uso serio a largo plazo, un VPS de
  pago (ej. Hetzner, DigitalOcean) o un plan de pago de Render te dará
  mejor rendimiento y almacenamiento persistente.

Si prefieres otro proveedor (Railway, Fly.io, un VPS propio...), el mismo
`Dockerfile` sirve para cualquiera de ellos: solo tienen que construir la
imagen y exponer el puerto 3000.

## 5. Cómo funciona por dentro

1. El usuario pega una URL de YouTube y pulsa "Generar clips".
2. El frontend llama a `POST /api/process`, que devuelve un `jobId` al
   instante y sigue trabajando en segundo plano.
3. El backend:
   - descarga el vídeo con **yt-dlp**,
   - lo transcribe con **faster-whisper** (obteniendo texto + marcas de
     tiempo),
   - envía la transcripción a un modelo de IA (OpenAI o Anthropic) para que
     elija los mejores fragmentos,
   - corta cada fragmento con **ffmpeg** y le incrusta subtítulos generados
     a partir de la transcripción.
4. El frontend consulta `GET /api/status/:jobId` cada pocos segundos hasta
   que el estado es `done`, y entonces muestra los clips con reproductor de
   vídeo y botón de descarga.

## 6. Variables de configuración (`backend/.env`)

| Variable            | Qué hace                                               |
|---------------------|---------------------------------------------------------|
| `PORT`               | Puerto del servidor backend                            |
| `OPENAI_API_KEY`     | Clave de OpenAI para elegir los mejores momentos        |
| `ANTHROPIC_API_KEY`  | Clave de Anthropic (alternativa a OpenAI)               |
| `WHISPER_MODEL`      | Tamaño del modelo whisper: tiny/base/small/medium/large |
| `MAX_CLIP_SECONDS`   | Duración máxima de cada clip generado                   |
| `CLIPS_PER_VIDEO`    | Cuántos clips generar por vídeo                         |

## 7. Posibles mejoras futuras

- Guardar el estado de los trabajos en una base de datos en vez de memoria,
  para que sobreviva a reinicios del servidor.
- Añadir una cola (BullMQ, por ejemplo) si varios usuarios piden clips a la
  vez, ya que descargar+transcribir+cortar consume CPU.
- Recortar automáticamente los clips a formato vertical (9:16) con
  recorte inteligente de la zona de interés (requiere detección de rostro
  u objeto).
- Autenticación de usuarios y límite de vídeos por persona.
