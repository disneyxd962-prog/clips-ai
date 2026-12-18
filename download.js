// services/download.js
// Descarga un vídeo de YouTube a partir de su URL usando yt-dlp.
//
// IMPORTANTE: descargar vídeos de YouTube debe cumplir siempre los
// Términos de Servicio de YouTube y los derechos de autor del contenido.
// Usa esta herramienta solo con vídeos propios, de dominio público,
// o para los que tengas permiso explícito de uso.

const path = require("path");
const fs = require("fs");
const youtubedl = require("youtube-dl-exec");

const STORAGE_DIR = path.join(__dirname, "..", "storage");

function isValidYoutubeUrl(url) {
  return /^(https?:\/\/)?(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)[\w-]+/.test(
    url
  );
}

/**
 * Descarga el vídeo (vídeo+audio combinados en mp4) de una URL de YouTube.
 * @param {string} url - URL del vídeo de YouTube
 * @param {string} jobId - identificador único del trabajo, para nombrar el archivo
 * @returns {Promise<{videoPath: string, title: string, durationSeconds: number}>}
 */
async function downloadYoutubeVideo(url, jobId) {
  if (!isValidYoutubeUrl(url)) {
    throw new Error("La URL no parece ser un enlace válido de YouTube.");
  }

  const jobDir = path.join(STORAGE_DIR, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  const outputTemplate = path.join(jobDir, "source.%(ext)s");

  // Pide primero info del vídeo (título y duración) sin descargar nada pesado
  const info = await youtubedl(url, {
    dumpSingleJson: true,
    noWarnings: true,
    noCheckCertificates: true,
    preferFreeFormats: true,
  });

  // Descarga el vídeo ya combinado en mp4 (vídeo + audio)
  await youtubedl(url, {
    output: outputTemplate,
    format: "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
    mergeOutputFormat: "mp4",
    noWarnings: true,
    noCheckCertificates: true,
  });

  // youtube-dl-exec no siempre deja el nombre final previsible,
  // así que buscamos el archivo "source.*" recién creado.
  const files = fs.readdirSync(jobDir).filter((f) => f.startsWith("source."));
  if (files.length === 0) {
    throw new Error("La descarga del vídeo falló: no se generó ningún archivo.");
  }
  const videoPath = path.join(jobDir, files[0]);

  return {
    videoPath,
    title: info.title || "video",
    durationSeconds: Math.round(info.duration || 0),
  };
}

module.exports = { downloadYoutubeVideo, isValidYoutubeUrl };
