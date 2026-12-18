// services/transcribe.js
// Llama al script de Python (faster-whisper) para transcribir el vídeo
// y devuelve los segmentos con sus marcas de tiempo.

const { spawn } = require("child_process");
const path = require("path");

const PYTHON_SCRIPT = path.join(__dirname, "transcribe.py");

/**
 * Transcribe un archivo de vídeo/audio.
 * @param {string} mediaPath - ruta local al archivo descargado
 * @param {string} model - tamaño del modelo whisper (tiny, base, small, medium, large)
 * @returns {Promise<{language: string, segments: {start:number, end:number, text:string}[]}>}
 */
function transcribeMedia(mediaPath, model = "base") {
  return new Promise((resolve, reject) => {
    const proc = spawn("python3", [PYTHON_SCRIPT, mediaPath, model]);

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data) => (stdout += data.toString()));
    proc.stderr.on("data", (data) => (stderr += data.toString()));

    proc.on("close", (code) => {
      if (code !== 0 && !stdout) {
        return reject(
          new Error(`La transcripción falló (código ${code}): ${stderr}`)
        );
      }
      try {
        const parsed = JSON.parse(stdout.trim().split("\n").pop());
        if (parsed.error) {
          return reject(new Error(parsed.error));
        }
        resolve(parsed);
      } catch (err) {
        reject(new Error(`No se pudo interpretar la transcripción: ${err.message}`));
      }
    });
  });
}

module.exports = { transcribeMedia };
