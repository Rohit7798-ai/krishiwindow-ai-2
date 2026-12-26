from __future__ import annotations

from datetime import datetime, timezone
import json
import os
import re
from typing import Any, Optional
from urllib.parse import urlparse
import httpx

from app.core.validation import TTLCache, validate_input_price_inr, validate_price_per_qtl
from app.engines.farm_context import _haversine_km
from app.schemas.farm import ConfidenceLevel, CropId, DistrictId, TrustMetadata
from app.schemas.phase2 import (
    DiaryEstimateRequest,
    DiaryEstimateResponse,
    DiseaseCandidate,
    DiseaseScanRequest,
    DiseaseScanResponse,
    InputCategory,
    InputPriceItem,
    InputPricesResponse,
    MandiAdvisorItem,
    MandiAdvisorResponse,
    MonthlyPriceAverage,
    SchemeItem,
    SchemesResponse,
    SellOrStoreAdvice,
)

_firecrawl_cache = TTLCache()
_firecrawl_range_cache = TTLCache()
_data_gov_cache = TTLCache()

_DATA_GOV_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070"
_DATA_GOV_COMMODITIES: dict[str, str] = {
    "cotton": "Cotton",
    "banana": "Banana",
    "onion": "Onion",
}
_SUPPORTED_DISTRICTS: set[str] = {"dhule", "jalgaon", "nashik"}


def _normalize_mandi_key(name: str) -> str:
    cleaned = re.sub(r"\([^)]*\)", "", name.lower())
    cleaned = re.sub(r"\b(?:apmc|banana\s+market)\b", "", cleaned)
    cleaned = cleaned.replace("nasik", "nashik")
    return re.sub(r"\s+", " ", cleaned).strip()


def _parse_data_gov_records(
    raw_records: list[dict[str, Any]],
    crop_id: CropId,
) -> list[dict[str, Any]]:
    """Sanitize and deduplicate data.gov.in Agmarknet records for supported districts."""
    by_market: dict[tuple[str, str], dict[str, Any]] = {}
    for rec in raw_records:
        if not isinstance(rec, dict):
            continue
        dist_raw = str(rec.get("district") or "").strip().lower()
        if dist_raw not in _SUPPORTED_DISTRICTS:
            continue
        market = str(rec.get("market") or "").strip()
        if not market:
            continue
        try:
            modal = float(str(rec.get("modal_price") or "").replace(",", ""))
        except ValueError:
            continue
        ok_modal, _ = validate_price_per_qtl(crop_id, modal)
        if not ok_modal:
            continue

        min_p: Optional[float] = None
        max_p: Optional[float] = None
        try:
            cand_min = float(str(rec.get("min_price") or "").replace(",", ""))
            cand_max = float(str(rec.get("max_price") or "").replace(",", ""))
            ok_min, _ = validate_price_per_qtl(crop_id, cand_min)
            ok_max, _ = validate_price_per_qtl(crop_id, cand_max)
            if ok_min and ok_max and cand_min <= cand_max:
                min_p, max_p = round(cand_min, 2), round(cand_max, 2)
        except ValueError:
            pass

        variety = str(rec.get("variety") or "").strip() or None
        arrival_date = str(rec.get("arrival_date") or "").strip() or None
        key = (_normalize_mandi_key(market), dist_raw)
        existing = by_market.get(key)
        if existing is not None:
            # Prefer higher modal price when multiple varieties/lots exist on the same date.
            if (arrival_date or "") < (existing.get("arrival_date") or ""):
                continue
            if (arrival_date or "") == (existing.get("arrival_date") or "") and modal <= existing["modal_price"]:
                continue

        by_market[key] = {
            "market": market,
            "district": dist_raw,
            "modal_price": round(modal, 2),
            "min_price": min_p,
            "max_price": max_p,
            "variety": variety,
            "arrival_date": arrival_date,
        }
    return list(by_market.values())


async def _fetch_data_gov_mandi_prices(crop_id: CropId) -> list[dict[str, Any]]:
    api_key = os.getenv("DATA_GOV_API_KEY", "").strip()
    if not api_key:
        return []

    cache_key = f"datagov:mandi:{crop_id}"
    cached = _data_gov_cache.get(cache_key)
    if cached is not None:
        return cached

    commodity = _DATA_GOV_COMMODITIES.get(crop_id, crop_id.title())
    url = f"https://api.data.gov.in/resource/{_DATA_GOV_RESOURCE_ID}"
    params = {
        "api-key": api_key,
        "format": "json",
        "limit": 200,
        "filters[state.keyword]": "Maharashtra",
        "filters[commodity]": commodity,
    }
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        ),
        "Accept": "application/json",
    }
    try:
        async with httpx.AsyncClient(timeout=25.0, headers=headers) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            payload = resp.json()
        raw_records = payload.get("records", [])
        if not isinstance(raw_records, list):
            return []
        parsed = _parse_data_gov_records(raw_records, crop_id)
        if parsed:
            _data_gov_cache.set(cache_key, parsed, ttl_seconds=3600)
        return parsed
    except Exception:
        return []

MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
_STOPWORDS = {
    "the", "and", "for", "with", "are", "was", "were", "from", "have", "has",
    "this", "that", "into", "near", "leaf", "leaves", "plant", "plants", "crop",
}


def _tokenize(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-z]{3,}", text.lower()) if t not in _STOPWORDS}


def _confidence_level(score: float) -> ConfidenceLevel:
    if score >= 0.7:
        return "high"
    if score >= 0.4:
        return "medium"
    return "low"


def _district_fallback_coords(districts_cfg: dict[str, Any], district_id: str) -> tuple[float, float]:
    taluka = districts_cfg[district_id]["talukas"][0]
    return float(taluka["latitude"]), float(taluka["longitude"])


async def _try_gemini_vision(
    crop_cfg: dict[str, Any],
    payload: DiseaseScanRequest,
) -> Optional[dict[str, Any]]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or not payload.image_base64:
        return None

    b64_data = payload.image_base64.split(",", 1)[-1].strip()
    if not b64_data:
        return None

    diseases_summary = [
        {"id": d["id"], "name": d["names"]["en"], "symptoms": d["symptoms"]}
        for d in crop_cfg.get("diseases", [])
    ]
    reason_lang_rule = {
        "mr": "Write the 'reason' field ONLY in natural Marathi using Devanagari script (मराठी).",
        "hi": "Write the 'reason' field ONLY in natural Hindi using Devanagari script (हिंदी).",
        "en": "Write the 'reason' field in clear, simple English.",
    }.get(payload.lang, "Write the 'reason' field in clear, simple English.")
    prompt = (
        f"You are an agricultural plant pathology classifier for {crop_cfg['names']['en']}. "
        "First check if the uploaded image actually shows a plant, leaf, stem, bulb, or crop. "
        "If the image is NOT a plant/crop (e.g. a person, car, room, screenshot, object, or unrelated scene), "
        "set is_plant_or_crop=false and image_status='not_a_crop_image' with matches=[]. "
        "If it is a healthy plant/leaf with no visible disease or pest damage, set is_plant_or_crop=true, "
        "image_status='healthy_crop', matches=[]. "
        "Otherwise set is_plant_or_crop=true, image_status='crop_disease' (or 'unclear' if blurry), and match ONLY against these verified disease IDs: "
        f"{json.dumps(diseases_summary)}. "
        f"Farmer symptoms: {payload.symptoms_text or 'none'}; selected: {payload.selected_symptoms}. "
        f"{reason_lang_rule} "
        "Return strict JSON: "
        "{\"is_plant_or_crop\": true, \"image_status\": \"crop_disease\", \"reason\": \"short explanation\", "
        "\"matches\": [{\"disease_id\": \"...\", \"confidence\": 0.0, \"matched_symptoms\": [\"...\"]}]}. "
        "Never invent chemical dosages."
    )
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    body = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {
                        "inline_data": {
                            "mime_type": payload.image_mime_type or "image/jpeg",
                            "data": b64_data,
                        }
                    },
                ]
            }
        ],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1},
    }
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(url, json=body)
            resp.raise_for_status()
            data = resp.json()
        raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(raw_text)
        valid_ids = {d["id"] for d in crop_cfg.get("diseases", [])}
        is_plant = bool(parsed.get("is_plant_or_crop", True))
        image_status = str(parsed.get("image_status") or ("crop_disease" if is_plant else "not_a_crop_image"))
        if not is_plant:
            image_status = "not_a_crop_image"
        reason = str(parsed.get("reason") or "").strip() or None

        results: list[tuple[str, float, list[str]]] = []
        for m in parsed.get("matches", []):
            did = m.get("disease_id")
            if did in valid_ids:
                conf = max(0.0, min(1.0, float(m.get("confidence", 0.5))))
                results.append((did, conf, [str(s) for s in m.get("matched_symptoms", [])]))
        return {
            "image_status": image_status,
            "reason": reason,
            "matches": results,
        }
    except Exception:
        return None


async def scan_crop_disease(
    crop_cfg: dict[str, Any],
    districts_cfg: dict[str, Any],
    payload: DiseaseScanRequest,
) -> DiseaseScanResponse:
    diseases = crop_cfg.get("diseases", [])
    disease_map = {d["id"]: d for d in diseases}
    kvk = districts_cfg[payload.district]["kvk"]
    now_iso = datetime.now(timezone.utc).isoformat()

    vision_out = await _try_gemini_vision(crop_cfg, payload)
    if vision_out and vision_out["image_status"] == "not_a_crop_image":
        default_not_crop = {
            "mr": "अपलोड केलेला फोटो पिकाचा किंवा पानाचा दिसत नाही.",
            "hi": "अपलोड की गई फोटो फसल या पत्ती की नहीं लग रही है।",
            "en": "Uploaded photo does not appear to be a crop or leaf image.",
        }.get(payload.lang, "Uploaded photo does not appear to be a crop or leaf image.")
        reason = vision_out.get("reason") or default_not_crop
        return DiseaseScanResponse(
            crop_id=payload.crop_id,
            district=payload.district,
            scan_mode="gemini_vision",
            image_status="not_a_crop_image",
            image_feedback=reason,
            candidates=[],
            follow_up_questions=[],
            requires_kvk_referral=True,
            kvk_referral=kvk,
            trust=TrustMetadata(
                data_used=[f"crop={payload.crop_id}", "has_image=True", "image_status=not_a_crop_image"],
                source=f"Gemini Vision Check + {crop_cfg['source_reference']}",
                freshness=now_iso,
                confidence="low",
                note=reason,
            ),
        )

    if vision_out and vision_out["image_status"] == "healthy_crop" and not vision_out["matches"] and not payload.selected_symptoms and not payload.symptoms_text:
        default_healthy = {
            "mr": "पिकाच्या फोटोमध्ये कोणताही रोग किंवा कीड दिसत नाही.",
            "hi": "फसल की फोटो में कोई रोग या कीट के लक्षण नहीं दिख रहे हैं।",
            "en": "No visible disease or pest symptoms detected in the crop photo.",
        }.get(payload.lang, "No visible disease or pest symptoms detected in the crop photo.")
        reason = vision_out.get("reason") or default_healthy
        return DiseaseScanResponse(
            crop_id=payload.crop_id,
            district=payload.district,
            scan_mode="gemini_vision",
            image_status="healthy_crop",
            image_feedback=reason,
            candidates=[],
            follow_up_questions=[],
            requires_kvk_referral=False,
            kvk_referral=kvk,
            trust=TrustMetadata(
                data_used=[f"crop={payload.crop_id}", "has_image=True", "image_status=healthy_crop"],
                source=f"Gemini Vision Check + {crop_cfg['source_reference']}",
                freshness=now_iso,
                confidence="medium",
                note=reason,
            ),
        )

    vision_matches = vision_out["matches"] if (vision_out and vision_out["matches"]) else None
    scan_mode: str = "gemini_vision" if vision_matches else "deterministic_symptom"
    image_status = (
        vision_out["image_status"]
        if (vision_out and vision_out["image_status"] in ("crop_disease", "healthy_crop", "unclear"))
        else ("unclear" if payload.image_base64 else "symptom_only")
    )
    image_feedback = vision_out.get("reason") if vision_out else None

    scored: list[tuple[dict[str, Any], float, list[str]]] = []
    if vision_matches:
        seen: set[str] = set()
        for did, conf, matched in vision_matches:
            if did in disease_map and did not in seen:
                scored.append((disease_map[did], conf, matched or disease_map[did]["symptoms"][:1]))
                seen.add(did)
        for d in diseases:
            if d["id"] not in seen:
                scored.append((d, 0.15, []))
    else:
        query_parts = [payload.symptoms_text or "", *payload.selected_symptoms]
        query_tokens = _tokenize(" ".join(query_parts))
        selected_lower = {s.strip().lower() for s in payload.selected_symptoms if s.strip()}

        for d in diseases:
            matched_symptoms: list[str] = []
            symptom_tokens: set[str] = set()
            for sym in d.get("symptoms", []):
                sym_toks = _tokenize(sym)
                symptom_tokens |= sym_toks
                if sym.lower() in selected_lower or (query_tokens and len(query_tokens & sym_toks) >= 1):
                    matched_symptoms.append(sym)
            name_tokens = _tokenize(" ".join(d.get("names", {}).values()))
            all_target_tokens = symptom_tokens | name_tokens

            if not query_tokens:
                score = 0.25
            else:
                overlap = len(query_tokens & all_target_tokens)
                denom = max(1, min(len(query_tokens), 6))
                score = min(0.95, round(0.15 + 0.8 * (overlap / denom), 2))
                if not matched_symptoms and overlap == 0:
                    score = 0.15
            scored.append((d, score, matched_symptoms))
        scored.sort(key=lambda item: item[1], reverse=True)

    top_candidates = scored[:3]
    candidates = [
        DiseaseCandidate(
            disease_id=d["id"],
            names=d["names"],
            confidence_score=round(score, 2),
            confidence_level=_confidence_level(score),
            matched_symptoms=matched or d["symptoms"][:1],
            follow_up_questions=d.get("follow_up_questions", []),
            treatment_steps=d.get("treatment_steps", []),
            source=d.get("source", crop_cfg["source_reference"]),
            do_not_prescribe_dosage_via_ai=True,
        )
        for d, score, matched in top_candidates
    ]

    top_score = candidates[0].confidence_score if candidates else 0.0
    requires_kvk = top_score < 0.5
    all_questions: list[str] = []
    for c in candidates:
        for q in c.follow_up_questions:
            if q not in all_questions:
                all_questions.append(q)

    return DiseaseScanResponse(
        crop_id=payload.crop_id,
        district=payload.district,
        scan_mode=scan_mode,  # type: ignore[arg-type]
        image_status=image_status,  # type: ignore[arg-type]
        image_feedback=image_feedback,
        candidates=candidates,
        follow_up_questions=all_questions[:4],
        requires_kvk_referral=requires_kvk,
        kvk_referral=kvk,
        trust=TrustMetadata(
            data_used=[
                f"crop={payload.crop_id}",
                f"scan_mode={scan_mode}",
                f"top_confidence={top_score}",
            ],
            source=f"{crop_cfg['source_reference']} + {'Gemini Vision' if scan_mode == 'gemini_vision' else 'Deterministic Symptom Matcher'}",
            freshness=now_iso,
            confidence=_confidence_level(top_score),
            note="Treatment steps come strictly from verified ICAR/MPKV tables; AI never invents chemical dosages.",
        ),
    )


async def _fetch_firecrawl_input_overrides(district: str) -> tuple[dict[str, float], bool]:
    cache_key = f"firecrawl:inputs:{district}"
    cached = _firecrawl_cache.get(cache_key)
    if cached is not None:
        return cached

    api_key = os.getenv("FIRECRAWL_API_KEY", "").strip()
    if not api_key:
        return {}, False

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.post(
                "https://api.firecrawl.dev/v2/search",
                headers={"Authorization": f"Bearer {api_key}"},
                json={"query": f"non subsidized NPK 19:19:19 fertilizer price {district} Maharashtra", "limit": 2},
            )
            resp.raise_for_status()
        # ponytail: Firecrawl search returns unstructured snippets; only mark firecrawl_live=True when actual price overrides are parsed.
        _firecrawl_cache.set(cache_key, ({}, False), ttl_seconds=3600)
        return {}, False
    except Exception:
        return {}, False


async def compare_input_prices(
    inputs_cfg: dict[str, Any],
    districts_cfg: dict[str, Any],
    district: DistrictId,
    area_acres: float,
    category: Optional[InputCategory] = None,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
) -> InputPricesResponse:
    farm_lat, farm_lon = (
        (lat, lon) if (lat is not None and lon is not None) else _district_fallback_coords(districts_cfg, district)
    )
    overrides, firecrawl_live = await _fetch_firecrawl_input_overrides(district)

    dealers = {d["id"]: d for d in inputs_cfg["dealers"]}
    district_dealers = [d for d in inputs_cfg["dealers"] if d["district"] == district] or inputs_cfg["dealers"]

    items: list[InputPriceItem] = []
    for prod in inputs_cfg["products"]:
        if category is not None and prod["category"] != category:
            continue
        rec_units = round(float(prod["recommended_units_per_acre"]) * area_acres, 2)
        for dealer in district_dealers:
            did = dealer["id"]
            if did not in prod["prices_by_dealer"]:
                continue
            raw_price = overrides.get(f"{prod['id']}:{did}", float(prod["prices_by_dealer"][did]))
            ok, _ = validate_input_price_inr(prod["category"], raw_price)
            if not ok:
                raw_price = float(prod["prices_by_dealer"][did])
                source: str = "reference_catalog"
            else:
                source = "firecrawl_live" if f"{prod['id']}:{did}" in overrides else "reference_catalog"

            dist_km = round(_haversine_km(farm_lat, farm_lon, float(dealer["latitude"]), float(dealer["longitude"])), 1)
            total_cost = round(raw_price * rec_units, 2)
            items.append(
                InputPriceItem(
                    product_id=prod["id"],
                    product_name=prod["name"],
                    category=prod["category"],
                    unit=prod["unit"],
                    dealer_id=did,
                    dealer_name=dealer["name"],
                    dealer_district=dealer["district"],
                    dealer_taluka=dealer["taluka"],
                    dealer_phone=dealer["phone"],
                    distance_km=dist_km,
                    unit_price_inr=round(raw_price, 2),
                    recommended_units=rec_units,
                    total_cost_inr=total_cost,
                    price_source=source,  # type: ignore[arg-type]
                )
            )

    items.sort(key=lambda x: (x.distance_km, x.total_cost_inr))
    return InputPricesResponse(
        district=district,
        area_acres=round(area_acres, 4),
        category=category,
        firecrawl_live=firecrawl_live,
        items=items,
        trust=TrustMetadata(
            data_used=[
                f"district={district}",
                f"area_acres={round(area_acres, 4)}",
                f"dealer_count={len(district_dealers)}",
                f"firecrawl_live={firecrawl_live}",
            ],
            source="Local Agro-Dealer Reference Catalog" + (" + Firecrawl Live Check" if firecrawl_live else ""),
            freshness=datetime.now(timezone.utc).isoformat(),
            confidence="high" if dealers else "medium",
            note="Ranked by nearest dealer distance and total area-scaled cost. All prices validated against sanity bounds.",
        ),
    )


def _extract_mandi_prices_from_text(
    text: str,
    mandi_names: list[str],
    crop_id: CropId,
) -> dict[str, float]:
    """Extract and sanity-check quintal modal prices mentioned near each mandi name."""
    extracted: dict[str, float] = {}
    if not text:
        return extracted

    price_pattern = re.compile(r"(?:₹|rs\.?|inr|modal[:\s]*)\s*([0-9][0-9,]{2,5}(?:\.[0-9]+)?)", re.IGNORECASE)
    for full_name in mandi_names:
        short_key = full_name.replace(" APMC", "").replace(" Banana Market", "").strip()
        for m_match in re.finditer(re.escape(short_key), text, re.IGNORECASE):
            start = m_match.start()
            end = min(len(text), m_match.end() + 160)
            window = text[start:end].split("\n")[0]
            for p_match in price_pattern.finditer(window):
                try:
                    val = float(p_match.group(1).replace(",", ""))
                except ValueError:
                    continue
                ok, _ = validate_price_per_qtl(crop_id, val)
                if ok:
                    extracted[full_name] = round(val, 2)
                    break
            if full_name in extracted:
                break
    return extracted


def _extract_mandi_ranges_from_text(
    text: str,
    mandi_names: list[str],
    crop_id: CropId,
) -> dict[str, tuple[float, float]]:
    """Extract and sanity-check min/max quintal prices mentioned near each mandi name."""
    ranges: dict[str, tuple[float, float]] = {}
    if not text:
        return ranges

    min_pattern = re.compile(r"min(?:imum)?(?:\s+price)?[:\s\-₹rs\.]*([0-9][0-9,]{2,5}(?:\.[0-9]+)?)", re.IGNORECASE)
    max_pattern = re.compile(r"max(?:imum)?(?:\s+price)?[:\s\-₹rs\.]*([0-9][0-9,]{2,5}(?:\.[0-9]+)?)", re.IGNORECASE)
    for full_name in mandi_names:
        short_key = full_name.replace(" APMC", "").replace(" Banana Market", "").strip()
        for m_match in re.finditer(re.escape(short_key), text, re.IGNORECASE):
            window = text[m_match.start() : min(len(text), m_match.end() + 240)].split("\n")[0]
            min_m = min_pattern.search(window)
            max_m = max_pattern.search(window)
            if not (min_m and max_m):
                continue
            try:
                min_v = float(min_m.group(1).replace(",", ""))
                max_v = float(max_m.group(1).replace(",", ""))
            except ValueError:
                continue
            ok_min, _ = validate_price_per_qtl(crop_id, min_v)
            ok_max, _ = validate_price_per_qtl(crop_id, max_v)
            if ok_min and ok_max and min_v <= max_v:
                ranges[full_name] = (round(min_v, 2), round(max_v, 2))
                break
    return ranges


async def _fetch_firecrawl_mandi_prices(
    crop_cfg: dict[str, Any],
    crop_id: CropId,
    district: DistrictId,
) -> tuple[dict[str, float], bool, list[str]]:
    cache_key = f"firecrawl:mandi:{crop_id}:{district}"
    cached = _firecrawl_cache.get(cache_key)
    if cached is not None:
        return cached

    api_key = os.getenv("FIRECRAWL_API_KEY", "").strip()
    if not api_key:
        return {}, False, []

    mandis = crop_cfg.get("mandis", [])
    mandi_names = [m["name"] for m in mandis]
    short_names = " ".join(m.replace(" APMC", "").replace(" Banana Market", "") for m in mandi_names[:3])
    crop_en = crop_cfg.get("names", {}).get("en", crop_id)
    query = (
        f"{crop_en} mandi modal price quintal {short_names} Maharashtra agmarknet msamb "
        "-site:facebook.com -site:instagram.com -site:youtube.com"
    )
    excluded_domains = ("facebook.com", "instagram.com", "youtube.com", "youtu.be", "pib.gov.in")

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.firecrawl.dev/v2/search",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "query": query,
                    "limit": 4,
                    "scrapeOptions": {"formats": ["markdown"]},
                },
            )
            resp.raise_for_status()
            payload = resp.json()

        results_list = payload.get("data", [])
        if isinstance(results_list, dict):
            results_list = results_list.get("web", [])

        combined_chunks: list[str] = []
        source_urls: list[str] = []
        for item in results_list or []:
            if not isinstance(item, dict):
                continue
            url = str(item.get("url") or "").strip()
            host = urlparse(url).netloc.lower().split(":")[0]
            if host and any(host == d or host.endswith(f".{d}") for d in excluded_domains):
                continue
            if url and url not in source_urls:
                source_urls.append(url)
            combined_chunks.append(
                "\n".join(
                    str(item.get(k) or "")
                    for k in ("title", "description", "markdown")
                )
            )

        joined_text = "\n".join(combined_chunks)
        overrides = _extract_mandi_prices_from_text(joined_text, mandi_names, crop_id)
        ranges = _extract_mandi_ranges_from_text(joined_text, mandi_names, crop_id)
        is_live = bool(overrides)
        result = (overrides, is_live, source_urls[:3])
        _firecrawl_cache.set(cache_key, result, ttl_seconds=3600)
        _firecrawl_range_cache.set(cache_key, ranges, ttl_seconds=3600)
        return result
    except Exception:
        return {}, False, []


def build_mandi_advisor(
    crop_cfg: dict[str, Any],
    districts_cfg: dict[str, Any],
    mandi_history_cfg: dict[str, Any],
    crop_id: CropId,
    district: DistrictId,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    month: Optional[int] = None,
    quantity_qtl: float = 10.0,
    live_prices: Optional[dict[str, float]] = None,
    live_ranges: Optional[dict[str, tuple[float, float]]] = None,
    data_gov_records: Optional[list[dict[str, Any]]] = None,
    firecrawl_live: bool = False,
    live_sources: Optional[list[str]] = None,
) -> MandiAdvisorResponse:
    farm_lat, farm_lon = (
        (lat, lon) if (lat is not None and lon is not None) else _district_fallback_coords(districts_cfg, district)
    )
    current_prices: dict[str, float] = mandi_history_cfg["current_mandi_prices"][crop_id]
    live_map = live_prices or {}
    ranges_map = live_ranges or {}
    gov_by_key = {
        (_normalize_mandi_key(r["market"]), r["district"]): r
        for r in (data_gov_records or [])
    }
    matched_gov_keys: set[tuple[str, str]] = set()
    mandi_items: list[MandiAdvisorItem] = []

    curr_month = month or datetime.now(timezone.utc).month
    monthly_raw: list[float] = [
        float(v) for v in mandi_history_cfg["monthly_averages"][crop_id][district]
    ]
    curr_avg = monthly_raw[curr_month - 1]

    for m in crop_cfg.get("mandis", []):
        dist_km = round(_haversine_km(farm_lat, farm_lon, float(m["latitude"]), float(m["longitude"])), 1)
        transport = max(40.0, round(dist_km * 2.5, 2))
        m_key = (_normalize_mandi_key(m["name"]), m["district"])
        gov_rec = gov_by_key.get(m_key)
        min_p: Optional[float] = None
        max_p: Optional[float] = None
        variety: Optional[str] = None
        arrival_date: Optional[str] = None
        if gov_rec is not None:
            matched_gov_keys.add(m_key)
            modal = float(gov_rec["modal_price"])
            min_p = gov_rec.get("min_price")
            max_p = gov_rec.get("max_price")
            variety = gov_rec.get("variety")
            arrival_date = gov_rec.get("arrival_date")
            p_source = "data_gov_live"
        elif m["name"] in live_map:
            modal = float(live_map[m["name"]])
            p_source = "firecrawl_live"
            if m["name"] in ranges_map:
                min_p, max_p = ranges_map[m["name"]]
        else:
            modal = float(current_prices.get(m["name"], 2000.0))
            p_source = "reference_baseline"
            if m["name"] in ranges_map:
                min_p, max_p = ranges_map[m["name"]]
        vs_seasonal_pct = round(((modal - curr_avg) / curr_avg) * 100.0, 1) if curr_avg > 0 else None
        net_price = round(modal - transport, 2)
        mandi_items.append(
            MandiAdvisorItem(
                name=m["name"],
                district=m["district"],
                distance_km=dist_km,
                modal_price_per_qtl_inr=round(modal, 2),
                transport_cost_per_qtl_inr=transport,
                net_price_per_qtl_inr=net_price,
                est_net_revenue_inr=round(net_price * quantity_qtl, 2),
                price_source=p_source,  # type: ignore[arg-type]
                variety=variety,
                arrival_date=arrival_date,
                min_price_per_qtl_inr=min_p,
                max_price_per_qtl_inr=max_p,
                vs_seasonal_avg_pct=vs_seasonal_pct,
            )
        )

    # Include any extra reporting APMCs from data.gov.in in supported districts.
    for g_key, g_rec in gov_by_key.items():
        if g_key in matched_gov_keys:
            continue
        g_dist = g_rec["district"]
        d_lat, d_lon = _district_fallback_coords(districts_cfg, g_dist)
        dist_km = round(_haversine_km(farm_lat, farm_lon, d_lat, d_lon), 1)
        transport = max(40.0, round(dist_km * 2.5, 2))
        modal = float(g_rec["modal_price"])
        net_price = round(modal - transport, 2)
        vs_seasonal_pct = round(((modal - curr_avg) / curr_avg) * 100.0, 1) if curr_avg > 0 else None
        mandi_items.append(
            MandiAdvisorItem(
                name=f"{g_rec['market']} APMC" if "apmc" not in g_rec["market"].lower() and "market" not in g_rec["market"].lower() else g_rec["market"],
                district=g_dist,  # type: ignore[arg-type]
                distance_km=dist_km,
                modal_price_per_qtl_inr=round(modal, 2),
                transport_cost_per_qtl_inr=transport,
                net_price_per_qtl_inr=net_price,
                est_net_revenue_inr=round(net_price * quantity_qtl, 2),
                price_source="data_gov_live",
                variety=g_rec.get("variety"),
                arrival_date=g_rec.get("arrival_date"),
                min_price_per_qtl_inr=g_rec.get("min_price"),
                max_price_per_qtl_inr=g_rec.get("max_price"),
                vs_seasonal_avg_pct=vs_seasonal_pct,
            )
        )

    # Home mandi baseline: nearest mandi in the farmer's district, or nearest overall if none in district.
    same_district = [m for m in mandi_items if m.district == district]
    home_mandi = min(same_district or mandi_items, key=lambda x: x.distance_km)
    for item in mandi_items:
        diff = round(item.modal_price_per_qtl_inr - home_mandi.modal_price_per_qtl_inr, 2)
        item.diff_vs_home_inr = diff
        item.diff_vs_home_pct = (
            round((diff / home_mandi.modal_price_per_qtl_inr) * 100.0, 1)
            if home_mandi.modal_price_per_qtl_inr > 0
            else 0.0
        )

    mandi_items.sort(key=lambda x: x.net_price_per_qtl_inr, reverse=True)
    best_mandi = mandi_items[0]
    best_modal_mandi = max(mandi_items, key=lambda x: x.modal_price_per_qtl_inr)

    monthly_averages = [
        MonthlyPriceAverage(month=idx + 1, month_label=MONTH_LABELS[idx], avg_modal_price_inr=val)
        for idx, val in enumerate(monthly_raw)
    ]
    next_month_idx = curr_month % 12
    next_avg = monthly_raw[next_month_idx]
    peak_val = max(monthly_raw)
    peak_month = monthly_raw.index(peak_val) + 1
    pct_change = round(((next_avg - curr_avg) / curr_avg) * 100.0, 1)

    if crop_id == "banana":
        # Banana is perishable once harvested; only hold if still on plant and next month rises >= 6%
        if pct_change >= 6.0:
            rec = "PARTIAL_SELL"
            rationale = (
                f"Historical {district.title()} banana averages rise {pct_change:+.1f}% next month "
                f"(₹{curr_avg:.0f} → ₹{next_avg:.0f}/qtl), but banana is perishable; stagger harvesting where possible."
            )
        else:
            rec = "SELL"
            rationale = (
                f"Current best net price is ₹{best_mandi.net_price_per_qtl_inr:.0f}/qtl at {best_mandi.name}. "
                f"Seasonal average next month is ₹{next_avg:.0f}/qtl ({pct_change:+.1f}%); sell promptly to avoid ripening loss."
            )
    elif pct_change >= 8.0:
        rec = "HOLD"
        rationale = (
            f"Historical seasonal average rises {pct_change:+.1f}% next month (₹{curr_avg:.0f} → ₹{next_avg:.0f}/qtl), "
            f"peaking in {MONTH_LABELS[peak_month - 1]} at ₹{peak_val:.0f}/qtl. Store in dry/ventilated conditions if feasible."
        )
    elif pct_change >= 3.0:
        rec = "PARTIAL_SELL"
        rationale = (
            f"Moderate seasonal upside ({pct_change:+.1f}%) next month toward {MONTH_LABELS[peak_month - 1]} peak "
            f"(₹{peak_val:.0f}/qtl). Sell 50% at {best_mandi.name} (₹{best_mandi.net_price_per_qtl_inr:.0f}/qtl net) to cover cash needs."
        )
    else:
        rec = "SELL"
        rationale = (
            f"Current {best_mandi.name} net price (₹{best_mandi.net_price_per_qtl_inr:.0f}/qtl after ₹{best_mandi.transport_cost_per_qtl_inr:.0f}/qtl transport) "
            f"is favorable versus next month's seasonal average (₹{next_avg:.0f}/qtl, {pct_change:+.1f}%)."
        )

    effective_data_gov_live = any(m.price_source == "data_gov_live" for m in mandi_items)
    effective_firecrawl_live = bool(firecrawl_live and best_mandi.price_source == "firecrawl_live")
    source_label = "APMC Reference Directory + Agmarknet/MSAMB 5-Year Seasonal Averages"
    if effective_data_gov_live:
        source_label = "data.gov.in Agmarknet Live API + 5-Year Seasonal Averages"
    elif effective_firecrawl_live:
        source_label = "Firecrawl v2 Live Mandi Scrape + 5-Year Seasonal Averages"

    return MandiAdvisorResponse(
        crop_id=crop_id,
        district=district,
        quantity_qtl=quantity_qtl,
        firecrawl_live=effective_firecrawl_live,
        data_gov_live=effective_data_gov_live,
        best_mandi=best_mandi,
        best_modal_mandi=best_modal_mandi,
        home_mandi_name=home_mandi.name,
        mandis=mandi_items,
        sell_or_store=SellOrStoreAdvice(
            recommendation=rec,  # type: ignore[arg-type]
            current_month=curr_month,
            current_month_avg_inr=curr_avg,
            next_month_avg_inr=next_avg,
            peak_month=peak_month,
            peak_month_label=MONTH_LABELS[peak_month - 1],
            peak_month_avg_inr=peak_val,
            expected_price_change_pct=pct_change,
            rationale=rationale,
            monthly_averages=monthly_averages,
        ),
        trust=TrustMetadata(
            data_used=[
                f"crop={crop_id}",
                f"district={district}",
                f"coords=({round(farm_lat, 4)}, {round(farm_lon, 4)})",
                f"month={curr_month}",
                f"data_gov_live={effective_data_gov_live}",
                f"firecrawl_live={effective_firecrawl_live}",
            ],
            source=source_label,
            freshness=datetime.now(timezone.utc).isoformat(),
            confidence="high",
            note="Net price = Modal price minus ₹2.5/km/qtl transport (min ₹40/qtl). All scraped prices validated against sanity bounds.",
        ),
    )


async def get_live_mandi_advisor(
    crop_cfg: dict[str, Any],
    districts_cfg: dict[str, Any],
    mandi_history_cfg: dict[str, Any],
    crop_id: CropId,
    district: DistrictId,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    month: Optional[int] = None,
    quantity_qtl: float = 10.0,
    force_refresh: bool = False,
) -> MandiAdvisorResponse:
    if force_refresh:
        _data_gov_cache._store.pop(f"datagov:mandi:{crop_id}", None)
        _firecrawl_cache._store.pop(f"firecrawl:mandi:{crop_id}:{district}", None)
        _firecrawl_range_cache._store.pop(f"firecrawl:mandi:{crop_id}:{district}", None)
    data_gov_records = await _fetch_data_gov_mandi_prices(crop_id)
    live_prices: dict[str, float] = {}
    live_ranges: Optional[dict[str, tuple[float, float]]] = None
    is_live = False
    sources: list[str] = []
    if not data_gov_records:
        live_prices, is_live, sources = await _fetch_firecrawl_mandi_prices(crop_cfg, crop_id, district)
        live_ranges = _firecrawl_range_cache.get(f"firecrawl:mandi:{crop_id}:{district}")
    return build_mandi_advisor(
        crop_cfg=crop_cfg,
        districts_cfg=districts_cfg,
        mandi_history_cfg=mandi_history_cfg,
        crop_id=crop_id,
        district=district,
        lat=lat,
        lon=lon,
        month=month,
        quantity_qtl=quantity_qtl,
        live_prices=live_prices,
        live_ranges=live_ranges,
        data_gov_records=data_gov_records,
        firecrawl_live=is_live,
        live_sources=sources,
    )


def estimate_farm_diary(payload: DiaryEstimateRequest) -> DiaryEstimateResponse:
    cost_by_cat: dict[str, float] = {}
    total_cost = 0.0
    recorded_rev = 0.0

    for entry in payload.entries:
        total_cost += entry.cost_inr
        recorded_rev += entry.revenue_inr
        cost_by_cat[entry.category] = round(cost_by_cat.get(entry.category, 0.0) + entry.cost_inr, 2)

    total_cost = round(total_cost, 2)
    recorded_rev = round(recorded_rev, 2)
    cost_per_acre = round(total_cost / payload.area_acres, 2)

    if payload.expected_yield_qtl is not None and payload.expected_price_per_qtl_inr is not None:
        expected_rev = round(payload.expected_yield_qtl * payload.expected_price_per_qtl_inr, 2)
    else:
        expected_rev = recorded_rev

    expected_profit = round(expected_rev - total_cost, 2)
    profit_per_acre = round(expected_profit / payload.area_acres, 2)

    return DiaryEstimateResponse(
        crop_id=payload.crop_id,
        area_acres=round(payload.area_acres, 4),
        entry_count=len(payload.entries),
        total_cost_inr=total_cost,
        cost_per_acre_inr=cost_per_acre,
        recorded_revenue_inr=recorded_rev,
        expected_revenue_inr=expected_rev,
        expected_profit_inr=expected_profit,
        expected_profit_per_acre_inr=profit_per_acre,
        cost_by_category=cost_by_cat,
        trust=TrustMetadata(
            data_used=[
                f"entries={len(payload.entries)}",
                f"area_acres={round(payload.area_acres, 4)}",
                f"crop={payload.crop_id}",
            ],
            source="Deterministic Farm Diary Accounting Engine",
            freshness=datetime.now(timezone.utc).isoformat(),
            confidence="high",
            note="All totals, cost/acre, and profit/acre are computed deterministically from your diary entries.",
        ),
    )


def filter_schemes(
    schemes_cfg: list[dict[str, Any]],
    district: Optional[DistrictId] = None,
    crop_id: Optional[CropId] = None,
) -> SchemesResponse:
    matched: list[SchemeItem] = []
    for s in schemes_cfg:
        if district is not None and district not in s.get("districts", []):
            continue
        if crop_id is not None and crop_id not in s.get("crops", []):
            continue
        matched.append(
            SchemeItem(
                id=s["id"],
                name=s["name"],
                level=s["level"],
                districts=s["districts"],
                crops=s["crops"],
                deadline=s.get("deadline"),
                benefit_summary=s["benefit_summary"],
                summary_en=s["summary_en"],
                summary_mr=s["summary_mr"],
                summary_hi=s["summary_hi"],
                source_url=s["source_url"],
            )
        )

    return SchemesResponse(
        district=district,
        crop_id=crop_id,
        total=len(matched),
        schemes=matched,
        trust=TrustMetadata(
            data_used=[
                f"district={district or 'all'}",
                f"crop_id={crop_id or 'all'}",
                f"matched={len(matched)}",
            ],
            source="MahaDBT / PoCRA / PM-KISAN / PMFBY Official Portals",
            freshness=datetime.now(timezone.utc).isoformat(),
            confidence="high",
            note="Verify exact village eligibility and document deadlines on MahaDBT / PMFBY portals.",
        ),
    )
