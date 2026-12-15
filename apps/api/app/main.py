import asyncio
from datetime import datetime, timezone
import os
from typing import Any
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from app.core.loader import load_crop, load_districts
from app.core.supabase_client import save_farm_context
from app.engines.farm_context import (
    build_disease_module,
    build_mandi_distances,
    compute_crop_stage,
    evaluate_weather_alerts,
    normalize_land_area,
    resolve_location,
    scale_fertilizer_for_area,
)
from app.routers.phase2 import router as phase2_router
from app.routers.phase3 import router as phase3_router
from app.schemas.farm import FarmContextResponse, FarmOnboardingRequest
from app.services.weather import fetch_nasa_power_history, fetch_open_meteo

app = FastAPI(
    title="KrishiWindow AI 2.0 API",
    version="0.1.0",
    description="Deterministic-core agricultural decision-support API for Dhule, Jalgaon, and Nashik.",
)

_cors_raw = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
_cors_origins = [o.strip() for o in _cors_raw.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(phase2_router)
app.include_router(phase3_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "krishiwindow-api"}


@app.get("/api/v1/reference/districts")
def get_districts() -> dict:
    return {"districts": load_districts()}


@app.get("/api/v1/reference/crops")
def get_crops() -> dict:
    crops = {}
    for cid in ("cotton", "banana", "onion"):
        cfg = load_crop(cid)
        crops[cid] = {
            "crop_id": cfg["crop_id"],
            "names": cfg["names"],
            "primary_district": cfg["primary_district"],
            "total_duration_days": cfg["total_duration_days"],
        }
    return {"crops": crops}


@app.post("/api/v1/farm/context", response_model=FarmContextResponse)
async def build_farm_context(payload: FarmOnboardingRequest) -> FarmContextResponse:
    districts_cfg = load_districts()
    try:
        location = resolve_location(
            districts_cfg=districts_cfg,
            district_id=payload.district,
            taluka_id=payload.taluka,
            latitude=payload.latitude,
            longitude=payload.longitude,
            location_source=payload.location_source,
            village_name=payload.village_name,
        )
        area = normalize_land_area(payload.area_value, payload.area_unit)
        crop_cfg = load_crop(payload.crop_id)
    except (KeyError, ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    stage_cfg, stage_output = compute_crop_stage(crop_cfg, payload.sowing_date)
    weather_raw, nasa_hist = await asyncio.gather(
        fetch_open_meteo(location.latitude, location.longitude),
        fetch_nasa_power_history(location.latitude, location.longitude),
    )
    weather_raw = {
        **weather_raw,
        "hist_30d_avg_temp_c": nasa_hist.get("hist_30d_avg_temp_c"),
        "hist_30d_rain_mm": nasa_hist.get("hist_30d_rain_mm"),
        "nasa_power_live": nasa_hist.get("is_live", False),
    }
    weather_output = evaluate_weather_alerts(stage_cfg, weather_raw)
    fertilizer_output = scale_fertilizer_for_area(stage_cfg, crop_cfg, area.acres)
    mandi_output = build_mandi_distances(crop_cfg, location.latitude, location.longitude)
    disease_output = build_disease_module(crop_cfg, location.kvk)

    return FarmContextResponse(
        generated_at=datetime.now(timezone.utc),
        crop_id=payload.crop_id,
        crop_names=crop_cfg["names"],
        area=area,
        location=location,
        stage=stage_output,
        weather=weather_output,
        fertilizer=fertilizer_output,
        mandi=mandi_output,
        disease=disease_output,
    )


@app.post("/api/v1/farm/save")
async def save_farm(payload: dict[str, Any]) -> dict[str, Any]:
    return await save_farm_context(payload)
