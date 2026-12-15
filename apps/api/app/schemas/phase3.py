from typing import Literal, Optional
from pydantic import BaseModel, Field

from app.schemas.farm import CropId, DistrictId, TrustMetadata

LangCode = Literal["mr", "hi", "en"]


class VoiceTranscribeRequest(BaseModel):
    audio_base64: str = Field(min_length=4)
    mime_type: str = "audio/webm"
    lang: LangCode = "mr"


class VoiceTranscribeResponse(BaseModel):
    transcript: str
    lang: LangCode
    provider: Literal["bhashini", "gemini_audio", "unavailable"]
    confidence: Literal["high", "medium", "low"]
    note: Optional[str] = None
    trust: TrustMetadata


class VoiceSynthesizeRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1500)
    lang: LangCode = "mr"


class VoiceSynthesizeResponse(BaseModel):
    lang: LangCode
    provider: Literal["bhashini", "browser_tts_fallback"]
    audio_base64: Optional[str] = None
    mime_type: Optional[str] = None
    fallback_text: str
    trust: TrustMetadata


class WhatsAppSimulateRequest(BaseModel):
    from_number: str = "+919876543210"
    district: DistrictId = "nashik"
    crop_id: CropId = "onion"
    lang: LangCode = "mr"
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    message_text: str = Field(min_length=1, max_length=1000)


class WhatsAppReplyResponse(BaseModel):
    to_number: str
    intent: Literal["weather", "mandi", "disease", "fertilizer", "help"]
    reply_text: str
    source: str
    kvk_contact: str
    trust: TrustMetadata
