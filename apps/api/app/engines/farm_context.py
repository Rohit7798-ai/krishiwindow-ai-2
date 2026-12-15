from datetime import date, datetime, timezone
import math
from typing import Any, Optional

from app.schemas.farm import (
    AreaUnit,
    DiseaseModuleOutput,
    FertilizerModuleOutput,
    MandiDistanceItem,
    MandiModuleOutput,
    NormalizedArea,
    ResolvedLocation,
    StageModuleOutput,
    TrustMetadata,
    WeatherAlert,
    WeatherModuleOutput,
)

ACRE_TO_HECTARE = 0.40468564224
HECTARE_TO_ACRE = 1.0 / ACRE_TO_HECTARE
# Standard Maharashtra revenue conversion: 1 Acre = 40 Gunthas; 1 Bigha (standard MH) = 25 Gunthas = 0.625 Acre
UNIT_TO_ACRES: dict[AreaUnit, float] = {
    "acre": 1.0,
    "hectare": HECTARE_TO_ACRE,
    "guntha": 0.025,
    "bigha": 0.625,
}


def normalize_land_area(value: float, unit: AreaUnit) -> NormalizedArea:
    if value <= 0:
        raise ValueError("Land area must be greater than zero")
    acres = value * UNIT_TO_ACRES[unit]
    hectares = acres * ACRE_TO_HECTARE
    gunthas = acres * 40.0
    return NormalizedArea(
        input_value=round(value, 4),
        input_unit=unit,
        acres=round(acres, 4),
        hectares=round(hectares, 4),
        gunthas=round(gunthas, 2),
    )


def resolve_location(
    districts_cfg: dict[str, Any],
    district_id: str,
    taluka_id: str,
    latitude: Optional[float],
    longitude: Optional[float],
    location_source: str,
    village_name: Optional[str],
) -> ResolvedLocation:
    district_cfg = districts_cfg[district_id]
    taluka_cfg = next((t for t in district_cfg["talukas"] if t["id"] == taluka_id), None)
    if taluka_cfg is None:
        raise ValueError(f"Taluka '{taluka_id}' does not belong to district '{district_id}'")

    resolved_lat = latitude if latitude is not None else float(taluka_cfg["latitude"])
    resolved_lon = longitude if longitude is not None else float(taluka_cfg["longitude"])
    effective_source = location_source if (latitude is not None and longitude is not None) else "manual"

    return ResolvedLocation(
        district=district_id,  # type: ignore[arg-type]
        district_names=district_cfg["names"],
        taluka_id=taluka_cfg["id"],
        taluka_names=taluka_cfg["names"],
        latitude=round(resolved_lat, 5),
        longitude=round(resolved_lon, 5),
        location_source=effective_source,  # type: ignore[arg-type]
        village_name=village_name,
        kvk=district_cfg["kvk"],
    )


def compute_crop_stage(crop_cfg: dict[str, Any], sowing_date: Optional[date]) -> tuple[dict[str, Any], StageModuleOutput]:
    stages = crop_cfg["stages"]
    now_iso = datetime.now(timezone.utc).isoformat()

    if sowing_date is None:
        stage = stages[0]
        return stage, StageModuleOutput(
            stage_id=stage["id"],
            stage_names=stage["names"],
            days_after_sowing=None,
            day_range=f"Day {stage['day_start']}–{stage['day_end']}",
            actions=stage["actions"],
            actions_i18n=stage.get("actions_i18n"),
            trust=TrustMetadata(
                data_used=["crop_config", "default_initial_stage"],
                source=crop_cfg["source_reference"],
                freshness=now_iso,
                confidence="medium",
                note="Sowing date not entered; showing initial stage. Add sowing date for exact stage tracking.",
            ),
        )

    das = max(0, (date.today() - sowing_date).days)
    matched = stages[-1]
    for s in stages:
        if s["day_start"] <= das <= s["day_end"]:
            matched = s
            break

    return matched, StageModuleOutput(
        stage_id=matched["id"],
        stage_names=matched["names"],
        days_after_sowing=das,
        day_range=f"Day {matched['day_start']}–{matched['day_end']}",
        actions=matched["actions"],
        actions_i18n=matched.get("actions_i18n"),
        trust=TrustMetadata(
            data_used=[f"sowing_date={sowing_date.isoformat()}", f"days_after_sowing={das}"],
            source=crop_cfg["source_reference"],
            freshness=now_iso,
            confidence="high",
        ),
    )


def evaluate_weather_alerts(stage_cfg: dict[str, Any], weather_data: dict[str, Any]) -> WeatherModuleOutput:
    thresholds = stage_cfg["weather_thresholds"]
    alerts: list[WeatherAlert] = []

    rain_72h = weather_data.get("rain_next_72h_mm")
    max_temp = weather_data.get("max_temp_next_3d_c")
    max_wind = weather_data.get("max_wind_kmh")
    current_temp = weather_data.get("current_temp_c")

    if rain_72h is not None and rain_72h >= thresholds["rain_alert_mm_72h"]:
        alerts.append(
            WeatherAlert(
                id="rain_risk_72h",
                severity="critical" if thresholds["rain_alert_mm_72h"] <= 15 else "warning",
                title="Rain Risk in Next 72 Hours",
                message=f"Forecast {rain_72h:.1f} mm rain exceeds stage threshold ({thresholds['rain_alert_mm_72h']} mm). Protect harvest/drainage.",
                rule_triggered=f"rain_next_72h_mm ({rain_72h:.1f}) >= {thresholds['rain_alert_mm_72h']}",
            )
        )

    if max_temp is not None and max_temp >= thresholds["max_temp_c"]:
        alerts.append(
            WeatherAlert(
                id="heat_stress",
                severity="warning",
                title="Heat Stress Risk",
                message=f"Forecast max {max_temp:.1f}°C reaches stage limit ({thresholds['max_temp_c']}°C). Maintain light irrigation.",
                rule_triggered=f"max_temp_next_3d_c ({max_temp:.1f}) >= {thresholds['max_temp_c']}",
            )
        )

    spray_ok = True
    if max_wind is not None and max_wind > thresholds["spray_max_wind_kmh"]:
        spray_ok = False
        alerts.append(
            WeatherAlert(
                id="spray_wind_block",
                severity="info",
                title="Avoid Foliar Spraying in High Wind",
                message=f"Wind up to {max_wind:.1f} km/h exceeds safe spray limit ({thresholds['spray_max_wind_kmh']} km/h).",
                rule_triggered=f"max_wind_kmh ({max_wind:.1f}) > {thresholds['spray_max_wind_kmh']}",
            )
        )

    source_str = weather_data.get("source", "Open-Meteo API")
    if weather_data.get("nasa_power_live"):
        source_str = f"{source_str} + NASA POWER (30d history)"

    return WeatherModuleOutput(
        current_temp_c=current_temp,
        max_temp_next_3d_c=max_temp,
        rain_next_72h_mm=rain_72h,
        max_wind_kmh=max_wind,
        hist_30d_avg_temp_c=weather_data.get("hist_30d_avg_temp_c"),
        hist_30d_rain_mm=weather_data.get("hist_30d_rain_mm"),
        spray_window_ok=spray_ok,
        alerts=alerts,
        trust=TrustMetadata(
            data_used=[
                f"lat={weather_data.get('latitude')}, lon={weather_data.get('longitude')}",
                f"stage_thresholds={stage_cfg['id']}",
            ],
            source=source_str,
            freshness=weather_data.get("fetched_at", datetime.now(timezone.utc).isoformat()),
            confidence="high" if weather_data.get("is_live") else "low",
            note=weather_data.get("note"),
        ),
    )


def scale_fertilizer_for_area(stage_cfg: dict[str, Any], crop_cfg: dict[str, Any], area_acres: float) -> FertilizerModuleOutput:
    fert = stage_cfg["fertilizer_per_acre"]
    now_iso = datetime.now(timezone.utc).isoformat()
    return FertilizerModuleOutput(
        is_generic_estimate=True,
        area_acres=round(area_acres, 4),
        nitrogen_kg=round(fert["nitrogen_kg"] * area_acres, 2),
        phosphorus_kg=round(fert["phosphorus_kg"] * area_acres, 2),
        potassium_kg=round(fert["potassium_kg"] * area_acres, 2),
        note=fert["note"],
        note_i18n=fert.get("note_i18n"),
        trust=TrustMetadata(
            data_used=[f"area_acres={round(area_acres, 4)}", f"stage={stage_cfg['id']}"],
            source=crop_cfg["source_reference"],
            freshness=now_iso,
            confidence="high",
            note="Deterministic stage-based NPK per acre from state package-of-practices.",
        ),
    )


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def build_mandi_distances(crop_cfg: dict[str, Any], farm_lat: float, farm_lon: float) -> MandiModuleOutput:
    # Deterministic transport cost heuristic: ₹2.5 per km per quintal (minimum ₹40/qtl local loading)
    # ponytail: static transport rate heuristic; Phase 2 will combine with live Firecrawl/Agmarknet modal prices.
    items: list[MandiDistanceItem] = []
    for m in crop_cfg.get("mandis", []):
        dist = _haversine_km(farm_lat, farm_lon, float(m["latitude"]), float(m["longitude"]))
        transport = max(40.0, round(dist * 2.5, 2))
        items.append(
            MandiDistanceItem(
                name=m["name"],
                district=m["district"],
                distance_km=round(dist, 1),
                est_transport_cost_per_qtl_inr=transport,
            )
        )
    items.sort(key=lambda x: x.distance_km)
    return MandiModuleOutput(
        nearby_mandis=items,
        trust=TrustMetadata(
            data_used=[f"farm_coords=({farm_lat}, {farm_lon})", "apmc_coordinates"],
            source="APMC Reference Directory + Haversine Distance",
            freshness=datetime.now(timezone.utc).isoformat(),
            confidence="high",
            note="Ranked by distance from your farm. Live modal prices will be layered in Phase 2.",
        ),
    )


def build_disease_module(crop_cfg: dict[str, Any], kvk: dict[str, str]) -> DiseaseModuleOutput:
    return DiseaseModuleOutput(
        available_diseases=crop_cfg.get("diseases", []),
        kvk_referral=kvk,
        trust=TrustMetadata(
            data_used=[f"crop={crop_cfg['crop_id']}", f"kvk={kvk['name']}"],
            source=crop_cfg["source_reference"],
            freshness=datetime.now(timezone.utc).isoformat(),
            confidence="high",
            note="Treatments are strictly from verified ICAR/MPKV tables; AI never invents chemical dosages.",
        ),
    )
