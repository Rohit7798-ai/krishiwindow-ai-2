import os
from typing import Any
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse, StreamingResponse

from app.engines.whatsapp import build_chat_turn, build_whatsapp_reply, stream_chat_turn
from app.schemas.phase3 import (
    ChatTurnRequest,
    ChatTurnResponse,
    VoiceSynthesizeRequest,
    VoiceSynthesizeResponse,
    VoiceTranscribeRequest,
    VoiceTranscribeResponse,
    WhatsAppReplyResponse,
    WhatsAppSimulateRequest,
)
from app.services.voice import synthesize_voice, transcribe_voice

router = APIRouter(prefix="/api/v1", tags=["phase3-reach"])


@router.get("/whatsapp/webhook")
def verify_whatsapp_webhook(
    hub_mode: str | None = Query(default=None, alias="hub.mode"),
    hub_verify_token: str | None = Query(default=None, alias="hub.verify_token"),
    hub_challenge: str | None = Query(default=None, alias="hub.challenge"),
):
    expected_token = os.getenv("WHATSAPP_VERIFY_TOKEN", "krishiwindow-verify")
    if hub_mode == "subscribe" and hub_verify_token == expected_token and hub_challenge:
        return PlainTextResponse(content=hub_challenge, status_code=200)
    raise HTTPException(status_code=403, detail="Invalid WhatsApp webhook verification token")


@router.post("/whatsapp/webhook")
async def receive_whatsapp_webhook(request: Request) -> dict[str, Any]:
    body = await request.json()
    # Support both Meta Cloud API JSON and Twilio-style simple JSON payloads
    from_number = "+910000000000"
    message_text = ""

    if "entry" in body:
        try:
            msg = body["entry"][0]["changes"][0]["value"]["messages"][0]
            from_number = msg.get("from", from_number)
            message_text = msg.get("text", {}).get("body", "")
        except (IndexError, KeyError, TypeError):
            pass
    else:
        from_number = str(body.get("From", body.get("from", from_number)))
        message_text = str(body.get("Body", body.get("text", "")))

    if not message_text.strip():
        return {"status": "ignored", "reason": "no_text_message"}

    reply = await build_whatsapp_reply(
        from_number=from_number,
        district="nashik",
        crop_id="onion",
        lang="mr",
        message_text=message_text,
    )
    return {"status": "processed", "reply": reply.model_dump()}


@router.post("/whatsapp/simulate", response_model=WhatsAppReplyResponse)
async def simulate_whatsapp(payload: WhatsAppSimulateRequest) -> WhatsAppReplyResponse:
    return await build_whatsapp_reply(
        from_number=payload.from_number,
        district=payload.district,
        crop_id=payload.crop_id,
        lang=payload.lang,
        message_text=payload.message_text,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )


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
