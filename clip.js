// services/clip.js
// Corta fragmentos del vídeo original con ffmpeg y les incrusta
// subtítulos generados a partir de la transcripción.

const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", ["-y", ...args]);
    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg falló (código ${code}):\n${stderr.slice(-1500)}`));
    });
  });
}

function formatSrtTime(seconds) {
  const ms = Math.round((seconds % 1) * 1000);
  const totalSeconds = Math.floor(seconds);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = (n, len = 2) => String(n).padStart(len, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

/**
 * Genera un archivo .srt con los segmentos que caen dentro del rango
 * [clipStart, clipEnd], con los tiempos reajustados a 0 en el clip.
 */
function writeSrtForClip(segments, clipStart, clipEnd, srtPath) {
  const relevant = segments.filter(
    (s) => s.end > clipStart && s.start < clipEnd
  );

  const lines = relevant.map((s, i) => {
    const start = Math.max(0, s.start - clipStart);
    const end = Math.min(clipEnd - clipStart, s.end - clipStart);
    return `${i + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${s.text}\n`;
  });

  fs.writeFileSync(srtPath, lines.join("\n"), "utf-8");
}

/**
 * Corta un clip del vídeo original y le incrusta los subtítulos.
 * @param {string} sourceVideoPath - vídeo original ya descargado
 * @param {{start:number,end:number,text:string}[]} segments - transcripción completa
 * @param {{start:number,end:number,title:string}} clipInfo - momento elegido por la IA
 * @param {string} outDir - carpeta donde guardar el clip resultante
 * @param {string} fileBaseName - nombre base del archivo de salida (sin extensión)
 */
async function createSubtitledClip(sourceVideoPath, segments, clipInfo, outDir, fileBaseName) {
  const { start, end } = clipInfo;
  const duration = Math.max(1, end - start);

  const srtPath = path.join(outDir, `${fileBaseName}.srt`);
  const outputPath = path.join(outDir, `${fileBaseName}.mp4`);

  writeSrtForClip(segments, start, end, srtPath);

  // Escapamos la ruta del srt para el filtro de ffmpeg (necesario en rutas con ':')
  const escapedSrt = srtPath.replace(/\\/g, "/").replace(/:/g, "\\:");

  const subtitleStyle =
    "FontName=Arial,FontSize=14,PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,BorderStyle=3,Outline=2,Shadow=0,Alignment=2,MarginV=40";

  await runFfmpeg([
    "-ss", String(start),
    "-i", sourceVideoPath,
    "-t", String(duration),
    "-vf", `subtitles=${escapedSrt}:force_style='${subtitleStyle}'`,
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "20",
    "-c:a", "aac",
    "-b:a", "128k",
    outputPath,
  ]);

  return outputPath;
}

module.exports = { createSubtitledClip, writeSrtForClip };
