#!/usr/bin/env python3
"""
transcribe.py

Transcribe un archivo de audio/vídeo usando faster-whisper y devuelve
el resultado como JSON por stdout: una lista de segmentos con
{start, end, text}.

Uso:
    python3 transcribe.py <ruta_al_video_o_audio> <modelo_whisper>

Requiere:
    pip install faster-whisper
"""

import sys
import json

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Falta la ruta del archivo a transcribir"}))
        sys.exit(1)

    media_path = sys.argv[1]
    model_size = sys.argv[2] if len(sys.argv) > 2 else "base"

    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print(json.dumps({
            "error": "faster-whisper no está instalado. Ejecuta: pip install faster-whisper"
        }))
        sys.exit(1)

    try:
        model = WhisperModel(model_size, device="cpu", compute_type="int8")
        segments, info = model.transcribe(media_path, vad_filter=True)

        result = []
        for seg in segments:
            result.append({
                "start": round(seg.start, 2),
                "end": round(seg.end, 2),
                "text": seg.text.strip(),
            })

        print(json.dumps({
            "language": info.language,
            "segments": result,
        }))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
