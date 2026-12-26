from datetime import date
from typing import Literal, Optional
from pydantic import BaseModel, Field

from app.schemas.farm import ConfidenceLevel, CropId, DistrictId, TrustMetadata

InputCategory = Literal[
    "complex_npk",
    "water_soluble",
    "micronutrient",
    "bio_fertilizer",
    "pesticide",
]

DiaryCategory = Literal[
    "seed",
    "fertilizer",
    "pesticide",
    "labor",
    "irrigation",
    "harvest",
]


# --- 1. Hybrid Disease Scanner ---
class DiseaseScanRequest(BaseModel):
    crop_id: CropId
    district: DistrictId
    lang: Literal["mr", "hi", "en"] = "en"
    symptoms_text: Optional[str] = None
    selected_symptoms: list[str] = Field(default_factory=list)
    image_base64: Optional[str] = None
    image_mime_type: Optional[str] = "image/jpeg"


class DiseaseCandidate(BaseModel):
    disease_id: str
    names: dict[str, str]
    confidence_score: float = Field(ge=0.0, le=1.0)
    confidence_level: ConfidenceLevel
    matched_symptoms: list[str]
    follow_up_questions: list[str]
    treatment_steps: list[str]
    source: str
    do_not_prescribe_dosage_via_ai: bool = True


class DiseaseScanResponse(BaseModel):
    crop_id: CropId
    district: DistrictId
    scan_mode: Literal["gemini_vision", "deterministic_symptom"]
    image_status: Literal["crop_disease", "healthy_crop", "not_a_crop_image", "unclear", "symptom_only"] = "symptom_only"
    image_feedback: Optional[str] = None
    candidates: list[DiseaseCandidate]
    follow_up_questions: list[str]
    requires_kvk_referral: bool
    kvk_referral: dict[str, str]
    trust: TrustMetadata


# --- 2. Non-Subsidized Input Price Comparison ---
class InputPriceItem(BaseModel):
    product_id: str
    product_name: str
    category: InputCategory
    unit: str
    dealer_id: str
    dealer_name: str
    dealer_district: DistrictId
    dealer_taluka: str
    dealer_phone: str
    distance_km: float
    unit_price_inr: float
    recommended_units: float
    total_cost_inr: float
    price_source: Literal["firecrawl_live", "reference_catalog"]


class InputPricesResponse(BaseModel):
    district: DistrictId
    area_acres: float
    category: Optional[InputCategory] = None
    firecrawl_live: bool
    items: list[InputPriceItem]
    trust: TrustMetadata


# --- 3. Best-Mandi Finder + Sell-or-Store Advisor ---
class MandiAdvisorItem(BaseModel):
    name: str
    district: DistrictId
    distance_km: float
    modal_price_per_qtl_inr: float
    transport_cost_per_qtl_inr: float
    net_price_per_qtl_inr: float
    est_net_revenue_inr: float
    price_source: Literal["data_gov_live", "firecrawl_live", "reference_baseline"] = "reference_baseline"
    variety: Optional[str] = None
    arrival_date: Optional[str] = None
    min_price_per_qtl_inr: Optional[float] = None
    max_price_per_qtl_inr: Optional[float] = None
    diff_vs_home_inr: Optional[float] = None
    diff_vs_home_pct: Optional[float] = None
    vs_seasonal_avg_pct: Optional[float] = None


class MonthlyPriceAverage(BaseModel):
    month: int
    month_label: str
    avg_modal_price_inr: float


class SellOrStoreAdvice(BaseModel):
    recommendation: Literal["SELL", "HOLD", "PARTIAL_SELL"]
    current_month: int
    current_month_avg_inr: float
    next_month_avg_inr: float
    peak_month: int
    peak_month_label: str
    peak_month_avg_inr: float
    expected_price_change_pct: float
    rationale: str
    monthly_averages: list[MonthlyPriceAverage]


class MandiAdvisorResponse(BaseModel):
    crop_id: CropId
    district: DistrictId
    quantity_qtl: float
    firecrawl_live: bool = False
    data_gov_live: bool = False
    best_mandi: MandiAdvisorItem
    best_modal_mandi: Optional[MandiAdvisorItem] = None
    home_mandi_name: Optional[str] = None
    mandis: list[MandiAdvisorItem]
    sell_or_store: SellOrStoreAdvice
    trust: TrustMetadata


# --- 4. Farm Diary & Profit Estimator ---
class DiaryEntryInput(BaseModel):
    log_date: date
    category: DiaryCategory
    item_name: str = Field(min_length=1, max_length=200)
    cost_inr: float = Field(ge=0)
    revenue_inr: float = Field(default=0.0, ge=0)
    notes: Optional[str] = None


class DiaryEstimateRequest(BaseModel):
    crop_id: CropId
    area_acres: float = Field(gt=0, le=10000)
    entries: list[DiaryEntryInput] = Field(default_factory=list)
    expected_yield_qtl: Optional[float] = Field(default=None, ge=0)
    expected_price_per_qtl_inr: Optional[float] = Field(default=None, ge=0)


class DiaryEstimateResponse(BaseModel):
    crop_id: CropId
    area_acres: float
    entry_count: int
    total_cost_inr: float
    cost_per_acre_inr: float
    recorded_revenue_inr: float
    expected_revenue_inr: float
    expected_profit_inr: float
    expected_profit_per_acre_inr: float
    cost_by_category: dict[str, float]
    trust: TrustMetadata


# --- 5. Scheme & Subsidy Finder ---
class SchemeItem(BaseModel):
    id: str
    name: str
    level: Literal["central", "state"]
    districts: list[str]
    crops: list[str]
    deadline: Optional[str] = None
    benefit_summary: str
    summary_en: str
    summary_mr: str
    summary_hi: str
    source_url: str


class SchemesResponse(BaseModel):
    district: Optional[DistrictId] = None
    crop_id: Optional[CropId] = None
    total: int
    schemes: list[SchemeItem]
    trust: TrustMetadata
