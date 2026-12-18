// server.js
// Servidor principal: expone una API REST que la web de frontend usa
// para pedir que se procese un vídeo de YouTube.

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");

const { downloadYoutubeVideo } = require("./services/download");
const { transcribeMedia } = require("./services/transcribe");
const { detectHighlights } = require("./services/highlights");
const { createSubtitledClip } = require("./services/clip");

const app = express();
const PORT = process.env.PORT || 3000;
const STORAGE_DIR = path.join(__dirname, "storage");
const MAX_CLIP_SECONDS = Number(process.env.MAX_CLIP_SECONDS || 60);
const CLIPS_PER_VIDEO = Number(process.env.CLIPS_PER_VIDEO || 3);

const FRONTEND_DIR = path.join(__dirname, "..", "frontend");

fs.mkdirSync(STORAGE_DIR, { recursive: true });

app.use(cors());
app.use(express.json());
app.use("/clips", express.static(STORAGE_DIR));

// Sirve la web (HTML/CSS/JS) desde el mismo servidor
app.use(express.static(FRONTEND_DIR));

// Guarda el estado de cada trabajo en memoria (para un proyecto real,
// usa una base de datos o una cola como Redis/BullMQ).
const jobs = new Map();

function updateJob(jobId, patch) {
  const current = jobs.get(jobId) || {};
  jobs.set(jobId, { ...current, ...patch });
}

app.post("/api/process", async (req, res) => {
  const { url } = req.body;
  if (!url) {
    return res.status(400).json({ error: "Falta la URL del vídeo de YouTube." });
  }

  const jobId = uuidv4();
  jobs.set(jobId, { status: "starting", progress: 0 });

  // Respondemos enseguida con el jobId; el procesado sigue en segundo plano
  // y el frontend consulta el progreso con /api/status/:jobId
  res.json({ jobId });

  processJob(jobId, url).catch((err) => {
    console.error(`[job ${jobId}] error:`, err);
    updateJob(jobId, { status: "error", error: err.message });
  });
});

app.get("/api/status/:jobId", (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: "Trabajo no encontrado." });
  res.json(job);
});

async function processJob(jobId, url) {
  const jobDir = path.join(STORAGE_DIR, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  updateJob(jobId, { status: "downloading", progress: 10 });
  const { videoPath, title } = await downloadYoutubeVideo(url, jobId);

  updateJob(jobId, { status: "transcribing", progress: 35, title });
  const { segments } = await transcribeMedia(videoPath, process.env.WHISPER_MODEL || "base");

  updateJob(jobId, { status: "analyzing", progress: 60 });
  const highlights = await detectHighlights(segments, CLIPS_PER_VIDEO, MAX_CLIP_SECONDS);

  updateJob(jobId, { status: "cutting", progress: 75 });
  const clips = [];
  for (let i = 0; i < highlights.length; i++) {
    const h = highlights[i];
    const fileBaseName = `clip-${i + 1}`;
    const outputPath = await createSubtitledClip(videoPath, segments, h, jobDir, fileBaseName);
    clips.push({
      title: h.title || `Clip ${i + 1}`,
      reason: h.reason || "",
      start: h.start,
      end: h.end,
      url: `/clips/${jobId}/${path.basename(outputPath)}`,
    });
    updateJob(jobId, { progress: 75 + Math.round(((i + 1) / highlights.length) * 20) });
  }

  updateJob(jobId, { status: "done", progress: 100, clips, title });
}

app.listen(PORT, () => {
  console.log(`✅ Clip-AI escuchando en http://localhost:${PORT}`);
  console.log(`   Abre esa URL en el navegador para usar la web.`);
});
