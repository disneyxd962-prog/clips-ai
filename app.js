// app.js
// Lógica del frontend: envía la URL al backend, consulta el progreso
// y muestra los clips generados cuando están listos.

// La web y el servidor ahora son el mismo origen (el backend sirve este
// frontend), así que las peticiones van a rutas relativas.
const API_BASE_URL = "";

const form = document.getElementById("clip-form");
const urlInput = document.getElementById("youtube-url");
const submitBtn = document.getElementById("submit-btn");

const statusCard = document.getElementById("status-card");
const statusText = document.getElementById("status-text");
const statusPercent = document.getElementById("status-percent");
const progressFill = document.getElementById("progress-fill");

const errorCard = document.getElementById("error-card");
const errorText = document.getElementById("error-text");

const resultsSection = document.getElementById("results");
const clipsGrid = document.getElementById("clips-grid");

const STATUS_LABELS = {
  starting: "Preparando…",
  downloading: "Descargando el vídeo de YouTube…",
  transcribing: "Transcribiendo el audio con IA…",
  analyzing: "Buscando los mejores momentos…",
  cutting: "Cortando los clips y añadiendo subtítulos…",
  done: "¡Listo!",
  error: "Ha ocurrido un error",
};

let pollTimer = null;

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  resetUI();

  const url = urlInput.value.trim();
  if (!url) return;

  submitBtn.disabled = true;
  statusCard.classList.remove("hidden");
  setStatus("starting", 0);

  try {
    const res = await fetch(`${API_BASE_URL}/api/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "No se pudo iniciar el procesado.");
    }

    const { jobId } = await res.json();
    pollTimer = setInterval(() => pollStatus(jobId), 2500);
  } catch (err) {
    showError(err.message);
    submitBtn.disabled = false;
  }
});

async function pollStatus(jobId) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/status/${jobId}`);
    if (!res.ok) throw new Error("No se encontró el trabajo.");

    const job = await res.json();
    setStatus(job.status, job.progress || 0);

    if (job.status === "done") {
      clearInterval(pollTimer);
      submitBtn.disabled = false;
      renderClips(job.clips || []);
    } else if (job.status === "error") {
      clearInterval(pollTimer);
      submitBtn.disabled = false;
      showError(job.error || "Error desconocido durante el procesado.");
    }
  } catch (err) {
    clearInterval(pollTimer);
    submitBtn.disabled = false;
    showError(err.message);
  }
}

function setStatus(status, progress) {
  statusText.textContent = STATUS_LABELS[status] || status;
  statusPercent.textContent = `${progress}%`;
  progressFill.style.width = `${progress}%`;
}

function showError(message) {
  errorCard.classList.remove("hidden");
  errorText.textContent = `⚠️ ${message}`;
  statusCard.classList.add("hidden");
}

function resetUI() {
  errorCard.classList.add("hidden");
  resultsSection.classList.add("hidden");
  clipsGrid.innerHTML = "";
  statusCard.classList.add("hidden");
  if (pollTimer) clearInterval(pollTimer);
}

function renderClips(clips) {
  if (clips.length === 0) {
    showError("No se generó ningún clip para este vídeo.");
    return;
  }

  clipsGrid.innerHTML = "";
  clips.forEach((clip) => {
    const card = document.createElement("div");
    card.className = "clip-card";

    const videoUrl = `${API_BASE_URL}${clip.url}`;

    card.innerHTML = `
      <video controls preload="metadata" src="${videoUrl}"></video>
      <div class="clip-info">
        <h3>${escapeHtml(clip.title)}</h3>
        <p>${escapeHtml(clip.reason || "")}</p>
        <a class="download-btn" href="${videoUrl}" download>⬇ Descargar clip</a>
      </div>
    `;
    clipsGrid.appendChild(card);
  });

  resultsSection.classList.remove("hidden");
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
