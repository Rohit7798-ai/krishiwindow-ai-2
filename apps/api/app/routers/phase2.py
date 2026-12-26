from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from app.core.loader import (
    load_crop,
    load_districts,
    load_inputs,
    load_mandi_history,
    load_schemes,
)
from app.engines.phase2 import (
    compare_input_prices,
    estimate_farm_diary,
    filter_schemes,
    get_live_mandi_advisor,
    scan_crop_disease,
)
from app.schemas.farm import CropId, DistrictId
from app.schemas.phase2 import (
    DiaryEstimateRequest,
    DiaryEstimateResponse,
    DiseaseScanRequest,
    DiseaseScanResponse,
    InputCategory,
    InputPricesResponse,
    MandiAdvisorResponse,
    SchemesResponse,
)

router = APIRouter(prefix="/api/v1", tags=["phase2"])


@router.post("/disease/scan", response_model=DiseaseScanResponse)
async def disease_scan(payload: DiseaseScanRequest) -> DiseaseScanResponse:
    try:
        crop_cfg = load_crop(payload.crop_id)
        districts_cfg = load_districts()
    except (KeyError, FileNotFoundError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return await scan_crop_disease(crop_cfg, districts_cfg, payload)


@router.get("/inputs/prices", response_model=InputPricesResponse)
async def input_prices(
    district: DistrictId,
    area_acres: float = Query(default=1.0, gt=0, le=10000),
    category: Optional[InputCategory] = None,
    lat: Optional[float] = Query(default=None, ge=-90, le=90),
    lon: Optional[float] = Query(default=None, ge=-180, le=180),
) -> InputPricesResponse:
    return await compare_input_prices(
        inputs_cfg=load_inputs(),
        districts_cfg=load_districts(),
        district=district,
        area_acres=area_acres,
        category=category,
        lat=lat,
        lon=lon,
    )


@router.get("/mandi/advisor", response_model=MandiAdvisorResponse)
async def mandi_advisor(
    crop_id: CropId,
    district: DistrictId,
    lat: Optional[float] = Query(default=None, ge=-90, le=90),
    lon: Optional[float] = Query(default=None, ge=-180, le=180),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    quantity_qtl: float = Query(default=10.0, gt=0, le=10000),
    force_refresh: bool = Query(default=False),
) -> MandiAdvisorResponse:
    try:
        crop_cfg = load_crop(crop_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return await get_live_mandi_advisor(
        crop_cfg=crop_cfg,
        districts_cfg=load_districts(),
        mandi_history_cfg=load_mandi_history(),
        crop_id=crop_id,
        district=district,
        lat=lat,
        lon=lon,
        month=month,
        quantity_qtl=quantity_qtl,
        force_refresh=force_refresh,
    )


@router.post("/diary/estimate", response_model=DiaryEstimateResponse)
def diary_estimate(payload: DiaryEstimateRequest) -> DiaryEstimateResponse:
    return estimate_farm_diary(payload)


@router.get("/schemes", response_model=SchemesResponse)
def get_schemes(
    district: Optional[DistrictId] = None,
    crop_id: Optional[CropId] = None,
) -> SchemesResponse:
    return filter_schemes(load_schemes(), district=district, crop_id=crop_id)
