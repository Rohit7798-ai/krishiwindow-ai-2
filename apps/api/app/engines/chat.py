from collections.abc import AsyncIterator
import asyncio
from dataclasses import dataclass
from datetime import datetime, timezone
import json
import os
import re
from typing import Any, Optional
import httpx

from app.core.loader import load_crop, load_districts, load_mandi_history
from app.engines.phase2 import (
    _data_gov_cache,
    build_mandi_advisor,
    get_live_mandi_advisor,
    scan_crop_disease,
)
from app.schemas.farm import CropId, DistrictId, TrustMetadata
from app.schemas.phase2 import DiseaseScanRequest
from app.schemas.phase3 import (
    ChatTurnRequest,
    ChatTurnResponse,
    LangCode,
)


@dataclass
class _AdvisoryReply:
    intent: str
    reply_text: str
    source: str
    kvk_contact: str
    trust: TrustMetadata


def _detect_intent(text: str) -> str:
    lowered = text.lower()
    if any(k in lowered for k in ("mandi", "price", "rate", "sell", "store", "भाव", "बाजार", "कांदा भाव", "मंडी")):
        return "mandi"
    if any(k in lowered for k in ("rain", "weather", "wind", "spray", "पाऊस", "हवामान", "वारा", "मौसम", "बारिश")):
        return "weather"
    if any(k in lowered for k in ("fertilizer", "npk", "urea", "dose", "खत", "मात्रा", "उर्वरक", "खाद")):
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
            "फुलकिडे",
            "ठिपके",
            "धब्बा",
            "पत्ती",
            "झुलसा",
            "कीट",
            "सुंडी",
            "पनामा",
            "सिगाटोका",
        )
    ):
        return "disease"
    return "help"


def _resolve_reply_lang(message_text: str, declared_lang: LangCode) -> LangCode:
    """Honor Marathi/Hindi when user inputs regional script or Romanized Marathi/Hindi, even if UI is EN."""
    has_devanagari = bool(re.search(r"[\u0900-\u097F]", message_text))
    low = message_text.lower()
    mr_words = ("आहे", "करा", "किती", "दाखव", "माझे", "पाहिजे", "नोंदव", "खत", "पाऊस", "कांदा", "केळी", "कापूस", "झाले", "ठेवा", "फवारणी", "काय", "kanda", "bhav", "favarni", "shet", "kiti")
    hi_words = ("है", "करें", "क्या", "कितना", "दिखाओ", "मेरा", "चाहिए", "लिखो", "खाद", "बारिश", "प्याज", "केला", "कपास", "pyaj", "kitna", "kaise", "fasal", "batao")
    if has_devanagari:
        if declared_lang in ("mr", "hi"):
            return declared_lang
        return "mr" if any(w in low for w in mr_words) else "hi"
    if declared_lang == "en":
        if any(w in low.split() for w in ("kanda", "bhav", "favarni", "shet", "kiti")):
            return "mr"
        if any(w in low.split() for w in ("pyaj", "kitna", "kaise", "fasal", "batao", "khad")):
            return "hi"
    return declared_lang


async def _build_advisory_reply(
    district: DistrictId,
    crop_id: CropId,
    lang: LangCode,
    message_text: str,
    latitude: float | None = None,
    longitude: float | None = None,
    quantity_qtl: float = 10.0,
) -> _AdvisoryReply:
    now_iso = datetime.now(timezone.utc).isoformat()
    lang = _resolve_reply_lang(message_text, lang)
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
        cached_gov = _data_gov_cache.get(f"datagov:mandi:{crop_id}")
        if cached_gov is not None:
            advisor = build_mandi_advisor(
                crop_cfg=crop_cfg,
                districts_cfg=districts_cfg,
                mandi_history_cfg=mandi_history_cfg,
                crop_id=crop_id,
                district=district,
                lat=latitude,
                lon=longitude,
                quantity_qtl=quantity_qtl,
                data_gov_records=cached_gov,
            )
        else:
            try:
                advisor = await asyncio.wait_for(
                    get_live_mandi_advisor(
                        crop_cfg=crop_cfg,
                        districts_cfg=districts_cfg,
                        mandi_history_cfg=mandi_history_cfg,
                        crop_id=crop_id,
                        district=district,
                        lat=latitude,
                        lon=longitude,
                        quantity_qtl=quantity_qtl,
                    ),
                    timeout=4.0,
                )
            except asyncio.TimeoutError:
                # ponytail: never block real-time chat on slow external mandi APIs; fall back to baseline.
                advisor = build_mandi_advisor(
                    crop_cfg=crop_cfg,
                    districts_cfg=districts_cfg,
                    mandi_history_cfg=mandi_history_cfg,
                    crop_id=crop_id,
                    district=district,
                    lat=latitude,
                    lon=longitude,
                    quantity_qtl=quantity_qtl,
                )
        best = advisor.best_mandi
        sos = advisor.sell_or_store
        if lang == "mr":
            rec_mr = "विक्री करा" if sos.recommendation.upper() == "SELL" else "साठवा / थांबा"
            reply = (
                f"[{crop_name} · {dist_name}] सर्वोत्तम मंडी: {best.name} "
                f"(निव्वळ दर ₹{best.net_price_per_qtl_inr}/क्विंटल, अंतर {best.distance_km} किमी). "
                f"सल्ला: {rec_mr}. पुढील महिन्याचा अंदाजित भाव ₹{sos.next_month_avg_inr}/क्विंटल आहे."
            )
        elif lang == "hi":
            rec_hi = "बेचें" if sos.recommendation.upper() == "SELL" else "भंडारण करें / रोकें"
            reply = (
                f"[{crop_name} · {dist_name}] सर्वश्रेष्ठ मंडी: {best.name} "
                f"(शुद्ध भाव ₹{best.net_price_per_qtl_inr}/क्विंटल, दूरी {best.distance_km} किमी). "
                f"सलाह: {rec_hi}। अगले महीने का अनुमानित औसत भाव ₹{sos.next_month_avg_inr}/क्विंटल है।"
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
                lang=lang,
                symptoms_text=message_text,
            ),
        )
        matched_top = scan.candidates[0] if (scan.candidates and not scan.requires_kvk_referral) else None
        if not matched_top:
            msg_norm = message_text.strip()
            for dis in crop_cfg.get("diseases", []):
                dis_mr = dis.get("names", {}).get("mr", "")
                dis_hi = dis.get("names", {}).get("hi", "")
                if (
                    (dis_mr and dis_mr in msg_norm)
                    or (dis_hi and dis_hi in msg_norm)
                    or any(
                        kw in msg_norm
                        for kw in ("करपा", "ठिपके", "फुलकिडे", "बोंडअळी", "पनामा", "सिगाटोका", "धब्बा", "झुलसा", "थ्रिप्स", "सुंडी")
                        if kw in dis_mr or kw in dis_hi
                    )
                ):
                    matched_top = type("Match", (), {
                        "names": dis["names"],
                        "confidence_level": "medium",
                        "treatment_steps": dis.get("treatment_steps", []),
                    })()
                    break

        if matched_top:
            top = matched_top
            step_i18n = {
                "Stop overhead irrigation and improve field drainage.": {
                    "mr": "तुषार सिंचन थांबवा आणि पाण्याचा निचरा करा.",
                    "hi": "ऊपरी सिंचाई रोकें और जल निकासी सुधारें।",
                },
                "Remove heavily blighted leaves if localized.": {
                    "mr": "जास्त खराब झालेली पाने काढून टाका.",
                    "hi": "अत्यधिक झुलसी पत्तियाँ हटा दें।",
                },
                "Install blue sticky traps at 6–8/acre and plant 2 rows of maize as a barrier crop around the plot.": {
                    "mr": "एकरी ६–८ निळे चिकट सापळे लावा व भोवती मक्याच्या २ रांगा लावा.",
                    "hi": "प्रति एकड़ 6–8 नीले चिपचिपे ट्रैप लगाएँ।",
                },
                "Avoid spraying during high wind (>15 km/h).": {
                    "mr": "जास्त वाऱ्यात (>१५ किमी/तास) फवारणी टाळा.",
                    "hi": "तेज़ हवा (>15 किमी/घंटा) में छिड़काव न करें।",
                },
                "Collect and destroy rosette flowers and fallen squares.": {
                    "mr": "डोमकळी फुले व गळालेल्या पात्या नष्ट करा.",
                    "hi": "रोसेट फूल और गिरी हुई कलियाँ नष्ट करें।",
                },
                "Install pheromone traps at 2/acre for monitoring and mass trapping.": {
                    "mr": "एकरी २ कामगंध सापळे लावा.",
                    "hi": "प्रति एकड़ 2 फेरोमोन ट्रैप लगाएँ।",
                },
                "Place 6–8 yellow sticky traps per acre.": {
                    "mr": "एकरी ६–८ पिवळे चिकट सापळे लावा.",
                    "hi": "प्रति एकड़ 6–8 पीले चिपचिपे ट्रैप लगाएँ।",
                },
                "Avoid unnecessary broad-spectrum sprays that kill ladybird beetles.": {
                    "mr": "मित्र कीटक नष्ट करणारी तीव्र फवारणी टाळा.",
                    "hi": "मित्र कीट नष्ट करने वाले तीव्र छिड़काव से बचें।",
                },
                "Prune and safely remove severely infected lower leaves to improve airflow.": {
                    "mr": "जास्त रोगट खालची पाने कापून नष्ट करा.",
                    "hi": "अत्यधिक संक्रमित निचली पत्तियाँ काटकर नष्ट करें।",
                },
                "Ensure field drainage to reduce humidity around the canopy.": {
                    "mr": "पाण्याचा निचरा करून आर्द्रता कमी करा.",
                    "hi": "नमी कम करने के लिए जल निकासी करें।",
                },
                "Isolate affected plants; do not move soil or irrigation water from infected patches to healthy rows.": {
                    "mr": "रोगट झाडे वेगळी करा व पाणी निरोगी रांगेत जाऊ देऊ नका.",
                    "hi": "संक्रमित पौधों को अलग करें और पानी स्वस्थ कतारों में न जाने दें।",
                },
                "Uproot and destroy confirmed infected mats away from the field.": {
                    "mr": "रोगट झाडे मुळासकट उपटून शेताबाहेर नष्ट करा.",
                    "hi": "संक्रमित पौधों को उखाड़कर खेत से बाहर नष्ट करें।",
                },
            }
            loc_steps = [
                step_i18n.get(s, {}).get(lang, s) if lang in ("mr", "hi") else s
                for s in top.treatment_steps[:2]
            ]
            steps = " ".join(loc_steps)
            conf_mr = {"high": "उच्च", "medium": "मध्यम", "low": "कमी"}.get(top.confidence_level, top.confidence_level)
            conf_hi = {"high": "उच्च", "medium": "मध्यम", "low": "कम"}.get(top.confidence_level, top.confidence_level)
            if lang == "mr":
                reply = f"[{crop_name}] संभाव्य समस्या: {top.names['mr']} ({conf_mr} खात्री). उपाय: {steps} अधिक मदतीसाठी: {kvk_line}"
            elif lang == "hi":
                reply = f"[{crop_name}] संभावित समस्या: {top.names['hi']} ({conf_hi} विश्वास). उपाय: {steps} सहायता: {kvk_line}"
            else:
                reply = f"[{crop_name}] Top match: {top.names['en']} ({top.confidence_level}). Action: {steps} KVK: {kvk_line}"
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
        note_loc = fert.get("note_i18n", {}).get(lang, fert["note"])
        if lang == "mr":
            reply = (
                f"[{crop_name} · {stage['names']['mr']}] प्रति एकर शिफारस: "
                f"N {fert['nitrogen_kg']} किलो, P {fert['phosphorus_kg']} किलो, K {fert['potassium_kg']} किलो. ({note_loc})"
            )
        elif lang == "hi":
            reply = (
                f"[{crop_name} · {stage['names']['hi']}] प्रति एकड़ अनुशंसा: "
                f"N {fert['nitrogen_kg']} किलो, P {fert['phosphorus_kg']} किलो, K {fert['potassium_kg']} किलो. ({note_loc})"
            )
        else:
            reply = (
                f"[{crop_name} · {stage['names']['en']}] Per-acre dose: "
                f"N {fert['nitrogen_kg']} kg, P {fert['phosphorus_kg']} kg, K {fert['potassium_kg']} kg. ({note_loc})"
            )
        source = crop_cfg["source_reference"]

    elif intent == "weather":
        stage = crop_cfg["stages"][0]
        th = stage["weather_thresholds"]
        if lang == "mr":
            reply = (
                f"[{crop_name} · {dist_name}] फवारणीसाठी वारा < {th['spray_max_wind_kmh']} किमी/तास असावा. "
                f"७२ तासांत पाऊस > {th['rain_alert_mm_72h']} मिमी असल्यास निचरा/काढणीची काळजी घ्या."
            )
        elif lang == "hi":
            reply = (
                f"[{crop_name} · {dist_name}] छिड़काव के लिए हवा < {th['spray_max_wind_kmh']} किमी/घंटा होनी चाहिए। "
                f"72 घंटों में बारिश > {th['rain_alert_mm_72h']} मिमी हो तो जल निकासी व कटाई का ध्यान रखें।"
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
                f"Smart Shetkari ({dist_name} · {crop_name}): "
                "मंडी भाव ('भाव'), रोग/कीड ('रोग'), खत मात्रा ('खत') किंवा हवामान ('हवामान') विचारण्यासाठी मेसेज करा."
            )
        elif lang == "hi":
            reply = (
                f"Smart Shetkari ({dist_name} · {crop_name}): "
                "मंडी भाव ('भाव'), रोग ('रोग'), खाद ('खाद') या मौसम ('मौसम') पूछने के लिए संदेश भेजें।"
            )
        else:
            reply = (
                f"Smart Shetkari ({dist_name} · {crop_name}): "
                "Ask about 'mandi', 'disease', 'fertilizer', or 'weather' for verified advice."
            )
        source = "KrishiWindow Deterministic Chat Router"

    return _AdvisoryReply(
        intent=intent,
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


def _quick_replies(lang: LangCode, intent: str) -> list[str]:
    if lang == "mr":
        if intent == "mandi":
            return ["जळगाव केळी भाव", "खत मात्रा किती?", "आजचे पान उघडा"]
        if intent == "disease":
            return ["रोग स्कॅनर उघडा", "फवारणी करू का?", "खत मात्रा किती?"]
        return ["कांदा भाव काय आहे?", "फवारणी करू का?", "रोग स्कॅनर उघडा"]
    if lang == "hi":
        if intent == "mandi":
            return ["जलगांव केला भाव", "खाद मात्रा कितनी?", "आज का पेज खोलें"]
        if intent == "disease":
            return ["रोग स्कैनर खोलें", "छिड़काव करूं क्या?", "खाद मात्रा कितनी?"]
        return ["मंडी भाव क्या है?", "छिड़काव करूं क्या?", "रोग स्कैनर खोलें"]
    return ["Best mandi price?", "Is spraying safe?", "Open disease scanner"]


_ADVISORY_INTENTS = ("mandi", "disease", "fertilizer", "weather", "help")


def _extract_mandi_targets(
    low: str,
    payload: ChatTurnRequest,
) -> tuple[CropId, DistrictId, Optional[int], Optional[CropId], Optional[DistrictId]]:
    explicit_crop: Optional[CropId] = (
        "cotton" if any(k in low for k in ("कापूस", "कपास", "cotton"))
        else "banana" if any(k in low for k in ("केळी", "केला", "banana"))
        else "onion" if any(k in low for k in ("कांदा", "प्याज", "onion"))
        else None
    )
    explicit_dist: Optional[DistrictId] = (
        "dhule" if any(k in low for k in ("धुळे", "धुले", "dhule"))
        else "jalgaon" if any(k in low for k in ("जळगाव", "जलगांव", "jalgaon"))
        else "nashik" if any(k in low for k in ("नाशिक", "नासिक", "nashik"))
        else None
    )
    qtl_match = re.search(r"(\d+)\s*(?:क्विंटल|qtl|quintal)", low)
    target_qtl = int(qtl_match.group(1)) if qtl_match else None
    return (
        explicit_crop or payload.crop_id,
        explicit_dist or payload.district,
        target_qtl,
        explicit_crop,
        explicit_dist,
    )


def _build_gemini_prompt(
    payload: ChatTurnRequest,
    effective_lang: LangCode,
    crop_name_en: str,
    kvk_contact: str,
    verified_data: str = "",
    target_crop: Optional[CropId] = None,
    target_dist: Optional[DistrictId] = None,
    intent: str = "",
) -> str:
    lang_label = {"mr": "Marathi", "hi": "Hindi", "en": "English"}[effective_lang]
    script_rule = {
        "mr": "ONLY in natural Marathi using Devanagari script (मराठी)",
        "hi": (
            "ONLY in natural, standard Hindi using Devanagari script (हिंदी). "
            "Do NOT output Marathi words or grammar such as 'आहेत', 'आहे', 'नाशिकचे', 'करा', 'घ्या', 'मध्ये', or 'पाहिजे' — "
            "always use standard Hindi equivalents ('हैं', 'है', 'नासिक के', 'करें', 'लें', 'में', 'चाहिए')"
        ),
        "en": "ONLY in clear, simple English",
    }[effective_lang]
    history_str = "\n".join(f"{h.role}: {h.text}" for h in payload.history[-4:])
    verified_block = f"VERIFIED FARM DATA: {verified_data}\n" if verified_data else ""
    eff_crop = target_crop or payload.crop_id
    eff_dist = target_dist or payload.district
    disease_rule = (
        " Never invent chemical spray dosages; advise checking KVK for chemical doses."
        if intent == "disease"
        else ""
    )
    return (
        f"You are Smart Shetkari, a warm, practical farming assistant.\n"
        f"CRITICAL LANGUAGE RULE: Respond {script_rule}. Even if context fields below are in English, "
        f"NEVER reply in English when {lang_label} is requested, and NEVER use markdown **bold** asterisks.\n"
        f"Farmer context: district={eff_dist}, crop={crop_name_en} ({eff_crop}), area={payload.area_acres} acres, KVK={kvk_contact}.\n"
        f"{verified_block}"
        f"Recent chat:\n{history_str}\n"
        f"Farmer asks: {payload.message_text.strip()}\n"
        f"Rewrite and expand the VERIFIED FARM DATA into a warm, natural spoken {lang_label} answer (2-3 sentences). "
        f"Preserve all exact prices, NPK numbers, thresholds, and KVK numbers from VERIFIED FARM DATA.{disease_rule}"
    )


async def build_chat_turn(payload: ChatTurnRequest, skip_llm: bool = False) -> ChatTurnResponse:
    now_iso = datetime.now(timezone.utc).isoformat()
    msg = payload.message_text.strip()
    lang = _resolve_reply_lang(msg, payload.lang)
    low = msg.lower()

    districts_cfg = load_districts()
    dist_cfg = districts_cfg[payload.district]
    kvk = dist_cfg["kvk"]
    kvk_line = f"{kvk['name']} ({kvk['phone']})"

    # 1. Task completion by voice
    if any(
        k in low
        for k in (
            "पहिले काम",
            "पहिलं काम",
            "पहला काम",
            "first task",
            "task 1",
            "दुसरे काम",
            "दुसरं काम",
            "दूसरा काम",
            "second task",
            "task 2",
            "काम पूर्ण",
            "काम झाले",
            "काम हो गया",
            "task done",
        )
    ):
        task_idx = 1 if any(k in low for k in ("दुसरे", "दुसरं", "दूसरा", "second", "task 2")) else 0
        reply = (
            f"आजचे काम #{task_idx + 1} पूर्ण म्हणून नोंदवले आहे."
            if lang == "mr"
            else f"आज का काम #{task_idx + 1} पूरा दर्ज किया गया है।"
            if lang == "hi"
            else f"Marked today's task #{task_idx + 1} as done."
        )
        return ChatTurnResponse(
            intent="task",
            reply_text=reply,
            action="toggle_task",
            action_params={"task_index": task_idx},
            quick_replies=_quick_replies(lang, "task"),
            kvk_contact=kvk_line,
            source="KrishiWindow Voice Action Router",
            trust=TrustMetadata(data_used=[f"crop={payload.crop_id}", "intent=task"], source="KrishiWindow Voice Action Router", freshness=now_iso, confidence="high"),
        )

    # 2. Farm Diary logging by voice (requires explicit log verb + number)
    amt_match = re.search(r"(\d[\d,]*)", msg)
    if amt_match and any(k in low for k in ("नोंदव", "नोंद करा", "खर्च", "विक्री", "लिखो", "दर्ज", "log", "add expense", "spent", "sold")):
        amount = float(amt_match.group(1).replace(",", ""))
        is_sale = any(k in low for k in ("विक्री", "बिक्री", "sale", "sold", "उत्पन्न", "कमाई"))
        has_dawa = bool(re.search(r"(?<![\u0900-\u097F])दवा(?![\u0900-\u097F])", low))
        cat = (
            "harvest"
            if is_sale or any(k in low for k in ("काढणी", "तोडणी", "कटाई", "harvest"))
            else "fertilizer"
            if any(k in low for k in ("खत", "खाद", "युरिया", "यूरिया", "urea", "npk")) or bool(re.search(r"\bdap\b", low))
            else "pesticide"
            if has_dawa or any(k in low for k in ("फवारणी", "औषध", "दवाई", "spray", "कीटकनाशक", "pesticide"))
            else "irrigation"
            if any(k in low for k in ("पाणी", "सिंचन", "ठिबक", "सिंचाई", "irrigation", "drip"))
            else "seed"
            if any(k in low for k in ("बियाणे", "बीज", "seed"))
            else "labor"
        )
        item_label = msg[:60]
        reply = (
            f"शेती नोंदवहीत ₹{int(amount):,} नोंदवले आहेत."
            if lang == "mr"
            else f"खेत डायरी में ₹{int(amount):,} दर्ज किए गए हैं।"
            if lang == "hi"
            else f"Logged ₹{int(amount):,} in your Farm Diary."
        )
        return ChatTurnResponse(
            intent="diary",
            reply_text=reply,
            action="add_diary_entry",
            action_params={
                "item_name": item_label,
                "category": cat,
                "cost_inr": 0.0 if is_sale else amount,
                "revenue_inr": amount if is_sale else 0.0,
            },
            quick_replies=["शेती नोंदवही उघडा" if lang == "mr" else "खेत डायरी खोलें" if lang == "hi" else "Open diary", *_quick_replies(lang, "diary")[:2]],
            kvk_contact=kvk_line,
            source="KrishiWindow Voice Action Router",
            trust=TrustMetadata(data_used=[f"crop={payload.crop_id}", "intent=diary"], source="KrishiWindow Voice Action Router", freshness=now_iso, confidence="high"),
        )

    # 3. Open Farm Setup / Read Hero Advice
    if any(k in low for k in ("शेत बदला", "पीक बदला", "खेत बदल", "फसल बदल", "change farm", "edit farm")):
        reply = (
            "शेताची माहिती बदलण्यासाठी फॉर्म उघडत आहे."
            if lang == "mr"
            else "खेत की जानकारी बदलने के लिए फॉर्म खोल रहे हैं।"
            if lang == "hi"
            else "Opening Farm Setup so you can update your plot."
        )
        return ChatTurnResponse(
            intent="farm_edit",
            reply_text=reply,
            action="open_farm_edit",
            quick_replies=_quick_replies(lang, "farm_edit"),
            kvk_contact=kvk_line,
            source="KrishiWindow Voice Action Router",
            trust=TrustMetadata(data_used=["intent=farm_edit"], source="KrishiWindow Voice Action Router", freshness=now_iso, confidence="high"),
        )

    if any(k in low for k in ("आजचा सल्ला वाच", "मुख्य सल्ला", "आज की सलाह", "read advice", "read hero")):
        reply = (
            "आजचा मुख्य सल्ला वाचून दाखवत आहे."
            if lang == "mr"
            else "आज की मुख्य सलाह सुना रहे हैं।"
            if lang == "hi"
            else "Reading today's priority decision."
        )
        return ChatTurnResponse(
            intent="navigation",
            reply_text=reply,
            action="read_hero",
            quick_replies=_quick_replies(lang, "weather"),
            kvk_contact=kvk_line,
            source="KrishiWindow Voice Action Router",
            trust=TrustMetadata(data_used=["intent=read_hero"], source="KrishiWindow Voice Action Router", freshness=now_iso, confidence="high"),
        )

    # 4. Extract crop/district/qtl BEFORE generic tab navigation so mandi filter commands win over navigate_tab
    target_crop, target_dist, target_qtl, explicit_crop, explicit_dist = _extract_mandi_targets(low, payload)

    nav_tab: str | None = None
    if any(k in low for k in ("उघड", "दाखव", "जा", "खोल", "दिखाओ", "open", "show", "go to")):
        if any(k in low for k in ("स्कॅनर", "रोग तपास", "रोग स्कैन", "scanner", "फोटो तपास")):
            nav_tab = "disease"
        elif any(k in low for k in ("मंडी", "बाजार", "mandi")):
            nav_tab = "mandi"
        elif any(k in low for k in ("निविष्ठा", "खत माहिती", "इनपुट", "खाद", "inputs", "fertilizer")):
            nav_tab = "inputs"
        elif any(k in low for k in ("नोंदवही", "डायरी", "diary", "हिशोब")):
            nav_tab = "diary"
        elif any(k in low for k in ("योजना", "scheme", "सबसिडी")):
            nav_tab = "schemes"
        elif any(k in low for k in ("आज", "मुख्य पान", "today", "home")):
            nav_tab = "overview"

    has_mandi_filter = explicit_crop is not None or explicit_dist is not None or target_qtl is not None
    if nav_tab and not (nav_tab == "mandi" and has_mandi_filter):
        tab_names = {
            "overview": {"mr": "आजचे पान", "hi": "आज का पेज", "en": "Today's Dashboard"},
            "disease": {"mr": "रोग स्कॅनर", "hi": "रोग स्कैनर", "en": "Disease Scanner"},
            "mandi": {"mr": "बाजारभाव सल्लागार", "hi": "मंडी सलाहकार", "en": "Mandi Advisor"},
            "inputs": {"mr": "खत व निविष्ठा", "hi": "खाद व इनपुट", "en": "Fertilizer & Inputs"},
            "diary": {"mr": "शेती नोंदवही", "hi": "खेत डायरी", "en": "Farm Diary"},
            "schemes": {"mr": "सरकारी योजना", "hi": "सरकारी योजनाएं", "en": "Government Schemes"},
        }
        tname = tab_names[nav_tab][lang]
        reply = (
            f"{tname} उघडत आहे."
            if lang == "mr"
            else f"{tname} खोल रहे हैं।"
            if lang == "hi"
            else f"Opening {tname}."
        )
        return ChatTurnResponse(
            intent="navigation",
            reply_text=reply,
            action="navigate_tab",
            action_params={"tab": nav_tab},
            quick_replies=_quick_replies(lang, nav_tab),
            kvk_contact=kvk_line,
            source="KrishiWindow Voice Action Router",
            trust=TrustMetadata(data_used=[f"tab={nav_tab}"], source="KrishiWindow Voice Action Router", freshness=now_iso, confidence="high"),
        )

    # 5. Grounded Advisory & Mandi Filter
    base_reply = await _build_advisory_reply(
        district=target_dist,
        crop_id=target_crop,
        lang=lang,
        message_text=msg,
        latitude=payload.latitude if target_dist == payload.district else None,
        longitude=payload.longitude if target_dist == payload.district else None,
        quantity_qtl=float(target_qtl or 10.0),
    )

    action: str = "none"
    action_params: dict[str, Any] = {}
    if base_reply.intent == "mandi" and (
        target_crop != payload.crop_id
        or target_dist != payload.district
        or target_qtl is not None
        or (nav_tab == "mandi" and has_mandi_filter)
    ):
        action = "set_mandi_filter"
        action_params = {"crop_id": target_crop, "district": target_dist}
        if target_qtl:
            action_params["quantity_qtl"] = target_qtl

    reply_text = base_reply.reply_text
    # Grounded Gemini rewrite/expansion for advisory intents when GEMINI_API_KEY is configured
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not skip_llm and base_reply.intent in _ADVISORY_INTENTS and gemini_key:
        try:
            target_crop_cfg = load_crop(target_crop)
            prompt = _build_gemini_prompt(
                payload,
                lang,
                target_crop_cfg["names"]["en"],
                base_reply.kvk_contact,
                verified_data=base_reply.reply_text,
                target_crop=target_crop,
                target_dist=target_dist,
                intent=base_reply.intent,
            )
            for model_name in ("gemini-2.5-flash", "gemini-2.5-flash-lite"):
                try:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={gemini_key}"
                    async with httpx.AsyncClient(timeout=8.0) as client:
                        r = await client.post(
                            url,
                            json={
                                "contents": [{"parts": [{"text": prompt}]}],
                                "generationConfig": {"thinkingConfig": {"thinkingBudget": 0}},
                            },
                        )
                        r.raise_for_status()
                        cand = (
                            r.json().get("candidates", [{}])[0]
                            .get("content", {})
                            .get("parts", [{}])[0]
                            .get("text", "")
                            .replace("**", "")
                            .strip()
                        )
                        if cand:
                            reply_text = cand
                            break
                except Exception:
                    continue
        except Exception:
            pass

    return ChatTurnResponse(
        intent=base_reply.intent,  # type: ignore[arg-type]
        reply_text=reply_text,
        action=action,  # type: ignore[arg-type]
        action_params=action_params,
        quick_replies=_quick_replies(lang, base_reply.intent),
        kvk_contact=base_reply.kvk_contact,
        source=base_reply.source,
        trust=base_reply.trust,
    )


def _sse_event(event: str, data: dict[str, object]) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


async def stream_chat_turn(payload: ChatTurnRequest) -> AsyncIterator[str]:
    """Stream real-time chat actions, text deltas, and completion metadata via SSE."""
    msg = payload.message_text.strip()
    effective_lang = _resolve_reply_lang(msg, payload.lang)
    target_crop, target_dist, _, _, _ = _extract_mandi_targets(msg.lower(), payload)
    base = await build_chat_turn(payload, skip_llm=True)
    yield _sse_event("action", {"action": base.action, "action_params": base.action_params})

    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    streamed_any = False
    if base.intent in _ADVISORY_INTENTS and gemini_key:
        try:
            target_crop_cfg = load_crop(target_crop)
            prompt = _build_gemini_prompt(
                payload,
                effective_lang,
                target_crop_cfg["names"]["en"],
                base.kvk_contact,
                verified_data=base.reply_text,
                target_crop=target_crop,
                target_dist=target_dist,
                intent=base.intent,
            )
            for model_name in ("gemini-2.5-flash", "gemini-2.5-flash-lite"):
                if streamed_any:
                    break
                try:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:streamGenerateContent?alt=sse&key={gemini_key}"
                    async with httpx.AsyncClient(timeout=15.0) as client:
                        async with client.stream(
                            "POST",
                            url,
                            json={
                                "contents": [{"parts": [{"text": prompt}]}],
                                "generationConfig": {"thinkingConfig": {"thinkingBudget": 0}},
                            },
                        ) as resp:
                            resp.raise_for_status()
                            async for line in resp.aiter_lines():
                                if not line.startswith("data:"):
                                    continue
                                raw_json = line[5:].strip()
                                if not raw_json or raw_json == "[DONE]":
                                    continue
                                chunk_obj = json.loads(raw_json)
                                text_piece = (
                                    chunk_obj.get("candidates", [{}])[0]
                                    .get("content", {})
                                    .get("parts", [{}])[0]
                                    .get("text", "")
                                    .replace("**", "")
                                )
                                if text_piece:
                                    streamed_any = True
                                    yield _sse_event("delta", {"text": text_piece})
                except Exception:
                    continue
        except Exception:
            streamed_any = False

    if not streamed_any:
        yield _sse_event("delta", {"text": base.reply_text})

    yield _sse_event(
        "done",
        {
            "intent": base.intent,
            "quick_replies": base.quick_replies,
            "kvk_contact": base.kvk_contact,
            "source": base.source,
            "trust": base.trust.model_dump(),
        },
    )
