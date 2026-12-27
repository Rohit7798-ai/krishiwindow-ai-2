import base64
from datetime import datetime, timezone
import os
import edge_tts
import httpx

from app.schemas.farm import TrustMetadata
from app.schemas.phase3 import (
    LangCode,
    VoiceSynthesizeResponse,
    VoiceTranscribeResponse,
)

BHASHINI_ASR_URL = os.getenv("BHASHINI_ASR_URL", "https://dhruva-api.bhashini.gov.in/services/inference/pipeline")
EDGE_TTS_VOICES: dict[LangCode, str] = {
    "mr": "mr-IN-AarohiNeural",
    "hi": "hi-IN-SwaraNeural",
    "en": "en-IN-NeerjaNeural",
}


async def transcribe_voice(audio_base64: str, mime_type: str, lang: LangCode) -> VoiceTranscribeResponse:
    now_iso = datetime.now(timezone.utc).isoformat()
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    bhashini_key = os.getenv("BHASHINI_API_KEY", "").strip()
    note = "Use on-device Web Speech API (mr-IN/hi-IN/en-IN) or configure GEMINI_API_KEY."

    if gemini_key:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={gemini_key}"
            prompt = f"Transcribe this farmer voice note verbatim in {lang} ({mime_type}). Return only the transcript text."
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    url,
                    json={
                        "contents": [
                            {
                                "parts": [
                                    {"text": prompt},
                                    {"inline_data": {"mime_type": mime_type, "data": audio_base64}},
                                ]
                            }
                        ],
                        "generationConfig": {"thinkingConfig": {"thinkingBudget": 0}},
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                text = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text", "")
                    .strip()
                )
                if text:
                    return VoiceTranscribeResponse(
                        transcript=text,
                        lang=lang,
                        provider="gemini_audio",
                        confidence="high",
                        trust=TrustMetadata(
                            data_used=[f"audio_mime={mime_type}", f"lang={lang}"],
                            source="Gemini 2.5 Flash Audio Transcription",
                            freshness=now_iso,
                            confidence="high",
                        ),
                    )
        except Exception as exc:
            note = f"Gemini audio transcription failed ({type(exc).__name__})."

    if bhashini_key:
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    BHASHINI_ASR_URL,
                    headers={"Authorization": bhashini_key},
                    json={
                        "pipelineTasks": [
                            {"taskType": "asr", "config": {"language": {"sourceLanguage": lang}}}
                        ],
                        "inputData": {"audio": [{"audioContent": audio_base64}]},
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                transcript = (
                    data.get("pipelineResponse", [{}])[0]
                    .get("output", [{}])[0]
                    .get("source", "")
                    .strip()
                )
                if transcript:
                    return VoiceTranscribeResponse(
                        transcript=transcript,
                        lang=lang,
                        provider="bhashini",
                        confidence="high",
                        trust=TrustMetadata(
                            data_used=[f"audio_mime={mime_type}", f"lang={lang}"],
                            source="Bhashini Dhruva ASR API",
                            freshness=now_iso,
                            confidence="high",
                        ),
                    )
        except Exception as exc:
            note = f"Bhashini ASR unavailable ({type(exc).__name__})."

    return VoiceTranscribeResponse(
        transcript="",
        lang=lang,
        provider="unavailable",
        confidence="low",
        note=note,
        trust=TrustMetadata(
            data_used=[f"lang={lang}"],
            source="Voice Service (offline/unconfigured fallback)",
            freshness=now_iso,
            confidence="low",
            note=note,
        ),
    )


async def synthesize_voice(text: str, lang: LangCode) -> VoiceSynthesizeResponse:
    now_iso = datetime.now(timezone.utc).isoformat()
    voice = EDGE_TTS_VOICES.get(lang, "mr-IN-AarohiNeural")

    try:
        communicate = edge_tts.Communicate(text, voice)
        audio_chunks = bytearray()
        async for chunk in communicate.stream():
            if chunk.get("type") == "audio" and chunk.get("data"):
                audio_chunks.extend(chunk["data"])
        if audio_chunks:
            return VoiceSynthesizeResponse(
                lang=lang,
                provider="edge_tts",
                audio_base64=base64.b64encode(bytes(audio_chunks)).decode("ascii"),
                mime_type="audio/mpeg",
                fallback_text=text,
                trust=TrustMetadata(
                    data_used=[f"text_chars={len(text)}", f"lang={lang}", f"voice={voice}"],
                    source=f"Microsoft Edge Neural TTS ({voice})",
                    freshness=now_iso,
                    confidence="high",
                ),
            )
    except Exception:
        pass

    bhashini_key = os.getenv("BHASHINI_API_KEY")

    if bhashini_key:
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    BHASHINI_ASR_URL,
                    headers={"Authorization": bhashini_key},
                    json={
                        "pipelineTasks": [
                            {"taskType": "tts", "config": {"language": {"sourceLanguage": lang}}}
                        ],
                        "inputData": {"input": [{"source": text}]},
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                audio_b64 = (
                    data.get("pipelineResponse", [{}])[0]
                    .get("audio", [{}])[0]
                    .get("audioContent")
                )
                if audio_b64:
                    return VoiceSynthesizeResponse(
                        lang=lang,
                        provider="bhashini",
                        audio_base64=audio_b64,
                        mime_type="audio/wav",
                        fallback_text=text,
                        trust=TrustMetadata(
                            data_used=[f"text_chars={len(text)}", f"lang={lang}"],
                            source="Bhashini Dhruva TTS API",
                            freshness=now_iso,
                            confidence="high",
                        ),
                    )
        except Exception:
            pass

    return VoiceSynthesizeResponse(
        lang=lang,
        provider="browser_tts_fallback",
        audio_base64=None,
        mime_type=None,
        fallback_text=text,
        trust=TrustMetadata(
            data_used=[f"text_chars={len(text)}", f"lang={lang}"],
            source="On-device Web Speech Synthesis fallback",
            freshness=now_iso,
            confidence="high",
            note="Using device speech synthesis for Marathi/Hindi/English playback.",
        ),
    )
