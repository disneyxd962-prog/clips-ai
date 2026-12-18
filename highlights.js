// services/highlights.js
// Usa un modelo de lenguaje (OpenAI o Anthropic, lo que tengas configurado
// en el .env) para analizar la transcripción y elegir los mejores
// momentos para convertir en clips.

const MAX_TRANSCRIPT_CHARS = 12000; // para no pasarnos de tamaño en el prompt

function buildTranscriptText(segments) {
  return segments
    .map((s) => `[${s.start.toFixed(1)}-${s.end.toFixed(1)}] ${s.text}`)
    .join("\n")
    .slice(0, MAX_TRANSCRIPT_CHARS);
}

function buildPrompt(segments, clipsCount, maxClipSeconds) {
  const transcript = buildTranscriptText(segments);
  return `Eres un editor de vídeo experto en encontrar los mejores momentos para redes sociales (estilo TikTok/Shorts/Reels).

A continuación tienes la transcripción de un vídeo, con marcas de tiempo en segundos entre corchetes.

Transcripción:
${transcript}

Tarea: elige los ${clipsCount} mejores fragmentos para convertir en clips independientes y virales.
Reglas:
- Cada clip debe durar como máximo ${maxClipSeconds} segundos.
- Cada clip debe tener sentido por sí solo (inicio y final naturales, sin cortar frases a la mitad).
- Prioriza momentos con gancho emocional, humor, datos sorprendentes o frases contundentes.
- Usa únicamente marcas de tiempo que existan en la transcripción.

Responde ÚNICAMENTE con un JSON válido, sin texto adicional, con esta forma exacta:
{"clips": [{"start": 12.3, "end": 45.0, "title": "Título corto y llamativo", "reason": "por qué es un buen clip"}]}`;
}

function extractJson(text) {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("La IA no devolvió un JSON reconocible.");
  return JSON.parse(match[0]);
}

async function callOpenAI(prompt) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
    }),
  });
  if (!res.ok) throw new Error(`Error de OpenAI: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content;
}

async function callAnthropic(prompt) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-5",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`Error de Anthropic: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.content[0].text;
}

/**
 * Detecta los mejores momentos del vídeo para convertirlos en clips.
 * @param {{start:number,end:number,text:string}[]} segments
 * @param {number} clipsCount
 * @param {number} maxClipSeconds
 */
async function detectHighlights(segments, clipsCount = 3, maxClipSeconds = 60) {
  const prompt = buildPrompt(segments, clipsCount, maxClipSeconds);

  let rawResponse;
  if (process.env.ANTHROPIC_API_KEY) {
    rawResponse = await callAnthropic(prompt);
  } else if (process.env.OPENAI_API_KEY) {
    rawResponse = await callOpenAI(prompt);
  } else {
    throw new Error(
      "No hay ninguna clave de IA configurada. Añade OPENAI_API_KEY o ANTHROPIC_API_KEY en el .env"
    );
  }

  const parsed = extractJson(rawResponse);
  if (!parsed.clips || !Array.isArray(parsed.clips)) {
    throw new Error("La respuesta de la IA no contenía una lista de clips válida.");
  }
  return parsed.clips;
}

module.exports = { detectHighlights };
