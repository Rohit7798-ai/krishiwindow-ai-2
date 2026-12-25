from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.engines.chat import build_chat_turn, stream_chat_turn
from app.schemas.phase3 import (
    ChatTurnRequest,
    ChatTurnResponse,
    VoiceSynthesizeRequest,
    VoiceSynthesizeResponse,
    VoiceTranscribeRequest,
    VoiceTranscribeResponse,
)
from app.services.voice import synthesize_voice, transcribe_voice

router = APIRouter(prefix="/api/v1", tags=["phase3-reach"])


@router.post("/chat/turn", response_model=ChatTurnResponse)
async def chat_turn(payload: ChatTurnRequest) -> ChatTurnResponse:
    return await build_chat_turn(payload)


@router.post("/chat/stream")
async def chat_stream(payload: ChatTurnRequest) -> StreamingResponse:
    return StreamingResponse(
        stream_chat_turn(payload),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/voice/transcribe", response_model=VoiceTranscribeResponse)
async def voice_transcribe(payload: VoiceTranscribeRequest) -> VoiceTranscribeResponse:
    return await transcribe_voice(payload.audio_base64, payload.mime_type, payload.lang)


@router.post("/voice/synthesize", response_model=VoiceSynthesizeResponse)
async def voice_synthesize(payload: VoiceSynthesizeRequest) -> VoiceSynthesizeResponse:
    return await synthesize_voice(payload.text, payload.lang)
