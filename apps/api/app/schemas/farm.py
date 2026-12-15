from datetime import date, datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


AreaUnit = Literal["acre", "hectare", "guntha", "bigha"]
DistrictId = Literal["dhule", "jalgaon", "nashik"]
CropId = Literal["cotton", "banana", "onion"]
LocationSource = Literal["gps", "manual"]
ConfidenceLevel = Literal["high", "medium", "low"]


class TrustMetadata(BaseModel):
    data_used: list[str]
    source: str
    freshness: str
    confidence: ConfidenceLevel
    note: Optional[str] = None


class FarmOnboardingRequest(BaseModel):
    district: DistrictId
    taluka: str
    crop_id: CropId
    sowing_date: Optional[date] = None
    area_value: float = Field(gt=0, le=10000)
    area_unit: AreaUnit
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    location_source: LocationSource = "manual"
    village_name: Optional[str] = None


class NormalizedArea(BaseModel):
    input_value: float
    input_unit: AreaUnit
    acres: float
    hectares: float
    gunthas: float


class ResolvedLocation(BaseModel):
    district: DistrictId
    district_names: dict[str, str]
    taluka_id: str
    taluka_names: dict[str, str]
    latitude: float
    longitude: float
    location_source: LocationSource
    village_name: Optional[str] = None
    kvk: dict[str, str]


class WeatherAlert(BaseModel):
    id: str
    severity: Literal["info", "warning", "critical"]
    title: str
    message: str
    rule_triggered: str


class WeatherModuleOutput(BaseModel):
    current_temp_c: Optional[float] = None
    max_temp_next_3d_c: Optional[float] = None
    rain_next_72h_mm: Optional[float] = None
    max_wind_kmh: Optional[float] = None
    hist_30d_avg_temp_c: Optional[float] = None
    hist_30d_rain_mm: Optional[float] = None
    spray_window_ok: bool
    alerts: list[WeatherAlert]
    trust: TrustMetadata


class StageModuleOutput(BaseModel):
    stage_id: str
    stage_names: dict[str, str]
    days_after_sowing: Optional[int] = None
    day_range: str
    actions: list[str]
    actions_i18n: Optional[dict[str, list[str]]] = None
    trust: TrustMetadata


class FertilizerModuleOutput(BaseModel):
    is_generic_estimate: bool
    area_acres: float
    nitrogen_kg: float
    phosphorus_kg: float
    potassium_kg: float
    note: str
    note_i18n: Optional[dict[str, str]] = None
    trust: TrustMetadata


class MandiDistanceItem(BaseModel):
    name: str
    district: str
    distance_km: float
    est_transport_cost_per_qtl_inr: float


class MandiModuleOutput(BaseModel):
    nearby_mandis: list[MandiDistanceItem]
    trust: TrustMetadata


class DiseaseModuleOutput(BaseModel):
    available_diseases: list[dict]
    kvk_referral: dict[str, str]
    trust: TrustMetadata


class FarmContextResponse(BaseModel):
    generated_at: datetime
    crop_id: CropId
    crop_names: dict[str, str]
    area: NormalizedArea
    location: ResolvedLocation
    stage: StageModuleOutput
    weather: WeatherModuleOutput
    fertilizer: FertilizerModuleOutput
    mandi: MandiModuleOutput
    disease: DiseaseModuleOutput
