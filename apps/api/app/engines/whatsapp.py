from datetime import datetime, timezone

from app.core.loader import load_crop, load_districts, load_mandi_history
from app.engines.phase2 import build_mandi_advisor, scan_crop_disease
from app.schemas.farm import CropId, DistrictId, TrustMetadata
from app.schemas.phase2 import DiseaseScanRequest
from app.schemas.phase3 import LangCode, WhatsAppReplyResponse


def _detect_intent(text: str) -> str:
    lowered = text.lower()
    if any(k in lowered for k in ("mandi", "price", "rate", "sell", "store", "भाव", "बाजार", "कांदा भाव", "मंडी")):
        return "mandi"
    if any(k in lowered for k in ("rain", "weather", "wind", "spray", "पाऊस", "हवामान", "वारा", "मौसम", "बारिश")):
        return "weather"
    if any(k in lowered for k in ("fertilizer", "npk", "urea", "dose", "खत", "मात्रा", "उर्वरक")):
        return "fertilizer"
    if any(
        k in lowered
        for k in (
            "spot",
            "leaf",
            "wilt",
            "worm",
            "thrips",
            "disease",
            "pest",
            "rosette",
            "boll",
            "larvae",
            "curl",
            "yellow",
            "blight",
            "रोग",
            "कीड",
            "करपा",
            "बोंडअळी",
        )
    ):
        return "disease"
    return "help"


async def build_whatsapp_reply(
    from_number: str,
    district: DistrictId,
    crop_id: CropId,
    lang: LangCode,
    message_text: str,
    latitude: float | None = None,
    longitude: float | None = None,
) -> WhatsAppReplyResponse:
    now_iso = datetime.now(timezone.utc).isoformat()
    districts_cfg = load_districts()
    district_cfg = districts_cfg[district]
    crop_cfg = load_crop(crop_id)
    kvk = district_cfg["kvk"]
    kvk_line = f"{kvk['name']} ({kvk['phone']})"

    intent = _detect_intent(message_text)
    crop_name = crop_cfg["names"][lang]
    dist_name = district_cfg["names"][lang]

    if intent == "mandi":
        mandi_history_cfg = load_mandi_history()
        advisor = build_mandi_advisor(
            crop_cfg=crop_cfg,
            districts_cfg=districts_cfg,
            mandi_history_cfg=mandi_history_cfg,
            crop_id=crop_id,
            district=district,
            lat=latitude,
            lon=longitude,
            quantity_qtl=10.0,
        )
        best = advisor.best_mandi
        sos = advisor.sell_or_store
        if lang == "mr":
            reply = (
                f"[{crop_name} · {dist_name}] सर्वोत्तम मंडी: {best.name} "
                f"(निव्वळ दर ₹{best.net_price_per_qtl_inr}/क्विंटल, अंतर {best.distance_km} किमी). "
                f"सल्ला: {sos.recommendation} — {sos.rationale}"
            )
        elif lang == "hi":
            reply = (
                f"[{crop_name} · {dist_name}] सर्वश्रेष्ठ मंडी: {best.name} "
                f"(शुद्ध भाव ₹{best.net_price_per_qtl_inr}/क्विंटल, दूरी {best.distance_km} किमी). "
                f"सलाह: {sos.recommendation} — {sos.rationale}"
            )
        else:
            reply = (
                f"[{crop_name} · {dist_name}] Best Mandi: {best.name} "
                f"(Net ₹{best.net_price_per_qtl_inr}/qtl, {best.distance_km} km). "
                f"Advisor: {sos.recommendation} — {sos.rationale}"
            )
        source = advisor.trust.source

    elif intent == "disease":
        scan = await scan_crop_disease(
            crop_cfg=crop_cfg,
            districts_cfg=districts_cfg,
            payload=DiseaseScanRequest(
                crop_id=crop_id,
                district=district,
                symptoms_text=message_text,
            ),
        )
        if scan.candidates and not scan.requires_kvk_referral:
            top = scan.candidates[0]
            steps = "; ".join(top.treatment_steps[:2])
            if lang == "mr":
                reply = f"[{crop_name}] संभाव्य समस्या: {top.names['mr']} ({top.confidence_level}). उपाय: {steps}. अधिक मदतीसाठी: {kvk_line}"
            elif lang == "hi":
                reply = f"[{crop_name}] संभावित समस्या: {top.names['hi']} ({top.confidence_level}). उपाय: {steps}. सहायता: {kvk_line}"
            else:
                reply = f"[{crop_name}] Top match: {top.names['en']} ({top.confidence_level}). Action: {steps}. KVK: {kvk_line}"
        else:
            if lang == "mr":
                reply = f"[{crop_name}] लक्षणे स्पष्ट नाहीत. कृपया पानाचा स्पष्ट फोटो पाठवा किंवा संपर्क साधा: {kvk_line}"
            elif lang == "hi":
                reply = f"[{crop_name}] लक्षण स्पष्ट नहीं हैं। कृपया पत्ती की साफ फोटो भेजें या संपर्क करें: {kvk_line}"
            else:
                reply = f"[{crop_name}] Symptoms unclear. Send a clear leaf photo or contact {kvk_line}."
        source = scan.trust.source

    elif intent == "fertilizer":
        stage = crop_cfg["stages"][0]
        fert = stage["fertilizer_per_acre"]
        if lang == "mr":
            reply = (
                f"[{crop_name} · {stage['names']['mr']}] प्रति एकर शिफारस: "
                f"N {fert['nitrogen_kg']} kg, P {fert['phosphorus_kg']} kg, K {fert['potassium_kg']} kg. ({fert['note']})"
            )
        elif lang == "hi":
            reply = (
                f"[{crop_name} · {stage['names']['hi']}] प्रति एकड़ अनुशंसा: "
                f"N {fert['nitrogen_kg']} kg, P {fert['phosphorus_kg']} kg, K {fert['potassium_kg']} kg. ({fert['note']})"
            )
        else:
            reply = (
                f"[{crop_name} · {stage['names']['en']}] Per-acre dose: "
                f"N {fert['nitrogen_kg']} kg, P {fert['phosphorus_kg']} kg, K {fert['potassium_kg']} kg. ({fert['note']})"
            )
        source = crop_cfg["source_reference"]

    elif intent == "weather":
        stage = crop_cfg["stages"][0]
        th = stage["weather_thresholds"]
        if lang == "mr":
            reply = (
                f"[{crop_name} · {dist_name}] फवारणीसाठी वारा < {th['spray_max_wind_kmh']} km/h असावा. "
                f"७२ तासांत पाऊस > {th['rain_alert_mm_72h']} mm असल्यास निचरा/काढणीची काळजी घ्या."
            )
        else:
            reply = (
                f"[{crop_name} · {dist_name}] Safe spray wind < {th['spray_max_wind_kmh']} km/h; "
                f"72h rain alert threshold: {th['rain_alert_mm_72h']} mm."
            )
        source = crop_cfg["source_reference"]

    else:
        intent = "help"
        if lang == "mr":
            reply = (
                f"KrishiWindow AI 2.0 ({dist_name} · {crop_name}): "
                "मंडी भाव ('भाव'), रोग/कीड ('रोग'), खत मात्रा ('खत') किंवा हवामान ('हवामान') विचारण्यासाठी मेसेज करा."
            )
        elif lang == "hi":
            reply = (
                f"KrishiWindow AI 2.0 ({dist_name} · {crop_name}): "
                "मंडी भाव ('भाव'), रोग ('रोग'), खाद ('खत') या मौसम ('मौसम') पूछने के लिए संदेश भेजें।"
            )
        else:
            reply = (
                f"KrishiWindow AI 2.0 ({dist_name} · {crop_name}): "
                "Reply with 'mandi', 'disease', 'fertilizer', or 'weather' for verified advice."
            )
        source = "KrishiWindow Deterministic WhatsApp Router"

    return WhatsAppReplyResponse(
        to_number=from_number,
        intent=intent,  # type: ignore[arg-type]
        reply_text=reply,
        source=source,
        kvk_contact=kvk_line,
        trust=TrustMetadata(
            data_used=[f"district={district}", f"crop={crop_id}", f"intent={intent}"],
            source=source,
            freshness=now_iso,
            confidence="high",
        ),
    )
