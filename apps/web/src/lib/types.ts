export type Lang = "mr" | "hi" | "en";
export type DistrictId = "dhule" | "jalgaon" | "nashik";
export type CropId = "cotton" | "banana" | "onion";
export type AreaUnit = "acre" | "hectare" | "guntha" | "bigha";

export interface TrustMetadata {
  data_used: string[];
  source: string;
  freshness: string;
  confidence: "high" | "medium" | "low";
  note?: string | null;
}

export interface FarmOnboardingInput {
  district: DistrictId;
  taluka: string;
  crop_id: CropId;
  sowing_date?: string | null;
  area_value: number;
  area_unit: AreaUnit;
  latitude?: number | null;
  longitude?: number | null;
  location_source: "gps" | "manual";
  village_name?: string | null;
}

export interface FarmContextResponse {
  generated_at: string;
  crop_id: CropId;
  crop_names: Record<Lang, string>;
  area: {
    input_value: number;
    input_unit: AreaUnit;
    acres: number;
    hectares: number;
    gunthas: number;
  };
  location: {
    district: DistrictId;
    district_names: Record<Lang, string>;
    taluka_id: string;
    taluka_names: Record<Lang, string>;
    latitude: number;
    longitude: number;
    location_source: "gps" | "manual";
    village_name?: string | null;
    kvk: { name: string; phone: string; location: string };
  };
  stage: {
    stage_id: string;
    stage_names: Record<Lang, string>;
    days_after_sowing: number | null;
    day_range: string;
    actions: string[];
    actions_i18n?: Record<Lang, string[]> | null;
    trust: TrustMetadata;
  };
  weather: {
    current_temp_c: number | null;
    max_temp_next_3d_c: number | null;
    rain_next_72h_mm: number | null;
    max_wind_kmh: number | null;
    hist_30d_avg_temp_c?: number | null;
    hist_30d_rain_mm?: number | null;
    spray_window_ok: boolean;
    alerts: {
      id: string;
      severity: "info" | "warning" | "critical";
      title: string;
      message: string;
      rule_triggered: string;
    }[];
    trust: TrustMetadata;
  };
  fertilizer: {
    is_generic_estimate: boolean;
    area_acres: number;
    nitrogen_kg: number;
    phosphorus_kg: number;
    potassium_kg: number;
    note: string;
    note_i18n?: Record<Lang, string> | null;
    trust: TrustMetadata;
  };
  mandi: {
    nearby_mandis: {
      name: string;
      district: string;
      distance_km: number;
      est_transport_cost_per_qtl_inr: number;
    }[];
    trust: TrustMetadata;
  };
  disease: {
    available_diseases: {
      id: string;
      names: Record<Lang, string>;
      symptoms: string[];
      treatment_steps: string[];
      source: string;
    }[];
    kvk_referral: { name: string; phone: string; location: string };
    trust: TrustMetadata;
  };
}

// --- Phase 2 Types ---

export type InputCategory =
  | "complex_npk"
  | "water_soluble"
  | "micronutrient"
  | "bio_fertilizer"
  | "pesticide";

export type DiaryCategory =
  | "seed"
  | "fertilizer"
  | "pesticide"
  | "labor"
  | "irrigation"
  | "harvest";

export interface DiseaseScanRequest {
  crop_id: CropId;
  district: DistrictId;
  symptoms_text?: string | null;
  selected_symptoms: string[];
  image_base64?: string | null;
  image_mime_type?: string | null;
}

export interface DiseaseCandidate {
  disease_id: string;
  names: Record<Lang, string>;
  confidence_score: number;
  confidence_level: "high" | "medium" | "low";
  matched_symptoms: string[];
  follow_up_questions: string[];
  treatment_steps: string[];
  source: string;
  do_not_prescribe_dosage_via_ai: boolean;
}

export interface DiseaseScanResponse {
  crop_id: CropId;
  district: DistrictId;
  scan_mode: "gemini_vision" | "deterministic_symptom";
  image_status?: "crop_disease" | "healthy_crop" | "not_a_crop_image" | "unclear" | "symptom_only";
  image_feedback?: string | null;
  candidates: DiseaseCandidate[];
  follow_up_questions: string[];
  requires_kvk_referral: boolean;
  kvk_referral: { name: string; phone: string; location: string };
  trust: TrustMetadata;
}

export interface InputPriceItem {
  product_id: string;
  product_name: string;
  category: InputCategory;
  unit: string;
  dealer_id: string;
  dealer_name: string;
  dealer_district: DistrictId;
  dealer_taluka: string;
  dealer_phone: string;
  distance_km: number;
  unit_price_inr: number;
  recommended_units: number;
  total_cost_inr: number;
  price_source: "firecrawl_live" | "reference_catalog";
}

export interface InputPricesResponse {
  district: DistrictId;
  area_acres: number;
  category?: InputCategory | null;
  firecrawl_live: boolean;
  items: InputPriceItem[];
  trust: TrustMetadata;
}

export interface MandiAdvisorItem {
  name: string;
  district: DistrictId;
  distance_km: number;
  modal_price_per_qtl_inr: number;
  transport_cost_per_qtl_inr: number;
  net_price_per_qtl_inr: number;
  est_net_revenue_inr: number;
  price_source?: "data_gov_live" | "firecrawl_live" | "reference_baseline";
  variety?: string | null;
  arrival_date?: string | null;
  min_price_per_qtl_inr?: number | null;
  max_price_per_qtl_inr?: number | null;
  diff_vs_home_inr?: number | null;
  diff_vs_home_pct?: number | null;
  vs_seasonal_avg_pct?: number | null;
}

export interface MonthlyPriceAverage {
  month: number;
  month_label: string;
  avg_modal_price_inr: number;
}

export interface SellOrStoreAdvice {
  recommendation: "SELL" | "HOLD" | "PARTIAL_SELL";
  current_month: number;
  current_month_avg_inr: number;
  next_month_avg_inr: number;
  peak_month: number;
  peak_month_label: string;
  peak_month_avg_inr: number;
  expected_price_change_pct: number;
  rationale: string;
  monthly_averages: MonthlyPriceAverage[];
}

export interface MandiAdvisorResponse {
  crop_id: CropId;
  district: DistrictId;
  quantity_qtl: number;
  firecrawl_live?: boolean;
  data_gov_live?: boolean;
  best_mandi: MandiAdvisorItem;
  best_modal_mandi?: MandiAdvisorItem | null;
  home_mandi_name?: string | null;
  mandis: MandiAdvisorItem[];
  sell_or_store: SellOrStoreAdvice;
  trust: TrustMetadata;
}

export interface DiaryEntryInput {
  log_date: string;
  category: DiaryCategory;
  item_name: string;
  cost_inr: number;
  revenue_inr: number;
  notes?: string | null;
}

export interface DiaryEstimateRequest {
  crop_id: CropId;
  area_acres: number;
  entries: DiaryEntryInput[];
  expected_yield_qtl?: number | null;
  expected_price_per_qtl_inr?: number | null;
}

export interface DiaryEstimateResponse {
  crop_id: CropId;
  area_acres: number;
  entry_count: number;
  total_cost_inr: number;
  cost_per_acre_inr: number;
  recorded_revenue_inr: number;
  expected_revenue_inr: number;
  expected_profit_inr: number;
  expected_profit_per_acre_inr: number;
  cost_by_category: Record<string, number>;
  trust: TrustMetadata;
}

export interface SchemeItem {
  id: string;
  name: string;
  level: "central" | "state";
  districts: string[];
  crops: string[];
  deadline?: string | null;
  benefit_summary: string;
  summary_en: string;
  summary_mr: string;
  summary_hi: string;
  source_url: string;
}

export interface SchemesResponse {
  district?: DistrictId | null;
  crop_id?: CropId | null;
  total: number;
  schemes: SchemeItem[];
  trust: TrustMetadata;
}

export interface VoiceSynthesizeResponse {
  lang: Lang;
  provider: "edge_tts" | "bhashini" | "browser_tts_fallback";
  audio_base64?: string | null;
  mime_type?: string | null;
  fallback_text: string;
  trust: TrustMetadata;
}

export type ChatActionType =
  | "none"
  | "navigate_tab"
  | "set_mandi_filter"
  | "add_diary_entry"
  | "toggle_task"
  | "open_farm_edit"
  | "read_hero"
  | "call_kvk";

export interface ChatTurnResponse {
  intent: "weather" | "mandi" | "disease" | "fertilizer" | "navigation" | "diary" | "task" | "farm_edit" | "help";
  reply_text: string;
  action: ChatActionType;
  action_params: Record<string, unknown>;
  quick_replies: string[];
  kvk_contact: string;
  source: string;
  trust: TrustMetadata;
}
