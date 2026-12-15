from datetime import date, timedelta
import pytest

from app.core.loader import load_crop, load_districts
from app.core.validation import validate_price_per_kg
from app.engines.farm_context import (
    compute_crop_stage,
    evaluate_weather_alerts,
    normalize_land_area,
    resolve_location,
    scale_fertilizer_for_area,
)


def test_normalize_land_area_units():
    # 40 gunthas == 1 acre
    g = normalize_land_area(40, "guntha")
    assert g.acres == 1.0
    assert g.gunthas == 40.0

    # 1 hectare == ~2.4711 acres
    h = normalize_land_area(1, "hectare")
    assert abs(h.acres - 2.4711) < 0.001

    # 2 bigha (MH: 0.625 acre each) == 1.25 acres
    b = normalize_land_area(2, "bigha")
    assert b.acres == 1.25


def test_resolve_location_taluka_fallback_and_gps():
    districts = load_districts()
    loc_manual = resolve_location(districts, "nashik", "niphad", None, None, "manual", "Lasalgaon")
    assert loc_manual.location_source == "manual"
    assert loc_manual.latitude == 20.0757

    loc_gps = resolve_location(districts, "jalgaon", "raver", 21.25, 76.03, "gps", None)
    assert loc_gps.location_source == "gps"
    assert loc_gps.latitude == 21.25

    with pytest.raises(ValueError):
        resolve_location(districts, "dhule", "niphad", None, None, "manual", None)


def test_compute_crop_stage_and_fertilizer_scaling():
    onion = load_crop("onion")
    # 105 days after sowing -> neck_fall_harvest_curing (96-120)
    sowing = date.today() - timedelta(days=105)
    stage_cfg, stage_out = compute_crop_stage(onion, sowing)
    assert stage_out.stage_id == "neck_fall_harvest_curing"
    assert stage_out.days_after_sowing == 105

    # Vegetative stage for 2 acres -> 22 * 2 = 44 kg N
    veg_stage = onion["stages"][1]
    fert = scale_fertilizer_for_area(veg_stage, onion, 2.0)
    assert fert.nitrogen_kg == 44.0
    assert fert.is_generic_estimate is True


def test_weather_alerts_and_price_sanity_bounds():
    onion = load_crop("onion")
    harvest_stage = onion["stages"][-1]  # rain_alert_mm_72h == 5
    weather_out = evaluate_weather_alerts(
        harvest_stage,
        {
            "latitude": 20.08,
            "longitude": 74.11,
            "current_temp_c": 31.0,
            "max_temp_next_3d_c": 34.0,
            "rain_next_72h_mm": 12.5,
            "max_wind_kmh": 18.0,
            "source": "Open-Meteo API",
            "fetched_at": "2026-12-08T00:00:00Z",
            "is_live": True,
        },
    )
    alert_ids = {a.id for a in weather_out.alerts}
    assert "rain_risk_72h" in alert_ids
    assert "spray_wind_block" in alert_ids
    assert weather_out.spray_window_ok is False

    # Reject absurd scraped onion price ₹5,000/kg
    ok, reason = validate_price_per_kg("onion", 5000.0)
    assert ok is False
    assert "sanity bounds" in (reason or "")
