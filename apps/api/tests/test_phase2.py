from fastapi.testclient import TestClient

from app.core.validation import validate_input_price_inr
from app.main import app

client = TestClient(app)


def test_disease_scan_deterministic_symptom_match_and_kvk_referral(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    # Strong symptom match for Onion Purple Blotch
    resp = client.post(
        "/api/v1/disease/scan",
        json={
            "crop_id": "onion",
            "district": "nashik",
            "symptoms_text": "purplish-brown lesions with yellow margins and tip dieback",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["scan_mode"] == "deterministic_symptom"
    assert len(data["candidates"]) >= 2
    top = data["candidates"][0]
    assert top["disease_id"] == "purple_blotch"
    assert top["do_not_prescribe_dosage_via_ai"] is True
    assert len(top["treatment_steps"]) >= 1
    assert data["trust"]["confidence"] in ("high", "medium", "low")

    # Vague input -> low confidence triggers KVK referral
    low_resp = client.post(
        "/api/v1/disease/scan",
        json={
            "crop_id": "cotton",
            "district": "dhule",
            "symptoms_text": "looks weak",
        },
    )
    assert low_resp.status_code == 200
    low_data = low_resp.json()
    assert low_data["requires_kvk_referral"] is True
    assert "Dhule" in low_data["kvk_referral"]["name"]


def test_disease_scan_rejects_random_non_crop_image(monkeypatch):
    import asyncio
    from app.core.loader import load_crop, load_districts
    from app.engines import phase2 as phase2_eng
    from app.schemas.phase2 import DiseaseScanRequest

    async def fake_vision(crop_cfg, payload):
        return {
            "image_status": "not_a_crop_image",
            "reason": "The uploaded photo shows a room/object, not a cotton plant or leaf.",
            "matches": [],
        }

    monkeypatch.setattr(phase2_eng, "_try_gemini_vision", fake_vision)
    res = asyncio.run(
        phase2_eng.scan_crop_disease(
            load_crop("cotton"),
            load_districts(),
            DiseaseScanRequest(crop_id="cotton", district="dhule", image_base64="ZmFrZQ=="),
        )
    )
    assert res.image_status == "not_a_crop_image"
    assert res.candidates == []
    assert res.requires_kvk_referral is True
    assert "not a cotton plant" in (res.image_feedback or "")


def test_input_prices_comparison_and_validation_bounds(monkeypatch):
    monkeypatch.delenv("FIRECRAWL_API_KEY", raising=False)

    resp = client.get(
        "/api/v1/inputs/prices",
        params={"district": "jalgaon", "area_acres": 2.5, "category": "water_soluble"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["district"] == "jalgaon"
    assert data["area_acres"] == 2.5
    assert data["firecrawl_live"] is False
    assert len(data["items"]) >= 2
    for item in data["items"]:
        assert item["category"] == "water_soluble"
        assert item["total_cost_inr"] == round(item["unit_price_inr"] * item["recommended_units"], 2)

    # Verify ranking is by nearest dealer distance then total cost
    distances = [i["distance_km"] for i in data["items"]]
    assert distances == sorted(distances)

    # Validation bounds check
    ok, _ = validate_input_price_inr("complex_npk", 1470.0)
    assert ok is True
    bad, reason = validate_input_price_inr("complex_npk", 99999.0)
    assert bad is False
    assert "sanity bounds" in (reason or "")


def test_mandi_advisor_best_mandi_and_sell_or_store(monkeypatch):
    from app.engines import phase2 as phase2_eng

    monkeypatch.delenv("FIRECRAWL_API_KEY", raising=False)
    monkeypatch.delenv("DATA_GOV_API_KEY", raising=False)
    phase2_eng._firecrawl_cache._store.clear()
    phase2_eng._data_gov_cache._store.clear()

    # Lasalgaon coordinates (Niphad, Nashik) during July (month=7) when onion prices rise toward Oct
    resp = client.get(
        "/api/v1/mandi/advisor",
        params={
            "crop_id": "onion",
            "district": "nashik",
            "lat": 20.14,
            "lon": 74.23,
            "month": 7,
            "quantity_qtl": 20,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["best_mandi"]["name"] == "Lasalgaon APMC"
    assert data["best_mandi"]["net_price_per_qtl_inr"] == round(
        data["best_mandi"]["modal_price_per_qtl_inr"] - data["best_mandi"]["transport_cost_per_qtl_inr"], 2
    )
    assert data["sell_or_store"]["recommendation"] in ("HOLD", "PARTIAL_SELL", "SELL")
    assert data["sell_or_store"]["recommendation"] == "HOLD"
    assert len(data["sell_or_store"]["monthly_averages"]) == 12


def test_firecrawl_mandi_extraction_and_sanity_bounds():
    from app.core.loader import load_crop, load_districts, load_mandi_history
    from app.engines.phase2 import _extract_mandi_prices_from_text, build_mandi_advisor

    sample_md = """
    Lasalgaon APMC Onion Modal Price today: ₹2,450 per quintal.
    Pimpalgaon Baswant APMC Onion rate: Rs. 500000 per quintal (corrupted outlier).
    Nashik APMC Onion Modal Price: ₹2,200/qtl.
    """
    extracted = _extract_mandi_prices_from_text(
        sample_md,
        ["Lasalgaon APMC", "Pimpalgaon Baswant APMC", "Nashik APMC"],
        "onion",
    )
    assert extracted["Lasalgaon APMC"] == 2450.0
    assert extracted["Nashik APMC"] == 2200.0
    assert "Pimpalgaon Baswant APMC" not in extracted

    advisor = build_mandi_advisor(
        crop_cfg=load_crop("onion"),
        districts_cfg=load_districts(),
        mandi_history_cfg=load_mandi_history(),
        crop_id="onion",
        district="nashik",
        live_prices=extracted,
        firecrawl_live=True,
        live_sources=["https://agmarknet.gov.in"],
    )
    assert advisor.firecrawl_live is True
    assert advisor.best_mandi.price_source == "firecrawl_live"
    assert "Firecrawl v2 Live Mandi Scrape" in advisor.trust.source
    assert "https://" not in advisor.trust.source

    # firecrawl_live is False when best_mandi uses reference_baseline
    partial_advisor = build_mandi_advisor(
        crop_cfg=load_crop("onion"),
        districts_cfg=load_districts(),
        mandi_history_cfg=load_mandi_history(),
        crop_id="onion",
        district="nashik",
        live_prices={"Nashik APMC": 1200.0},
        firecrawl_live=True,
        live_sources=["https://agmarknet.gov.in"],
    )
    assert partial_advisor.best_mandi.price_source == "reference_baseline"
    assert partial_advisor.firecrawl_live is False


def test_firecrawl_excludes_social_and_pib_domains(monkeypatch):
    import asyncio
    import httpx
    from app.core.loader import load_crop
    from app.engines import phase2 as phase2_eng

    captured = {}

    class FakeResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "data": [
                    {"url": "https://www.facebook.com/post/1", "markdown": "Lasalgaon APMC ₹9999"},
                    {"url": "https://www.youtube.com/watch?v=1", "markdown": "Lasalgaon APMC ₹8888"},
                    {"url": "https://pib.gov.in/PressReleasePage.aspx?PRID=1", "markdown": "Lasalgaon APMC ₹7777"},
                    {"url": "https://agmarknet.gov.in/onion", "markdown": "Lasalgaon APMC ₹2350"},
                ]
            }

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, headers=None, json=None):
            captured["query"] = json["query"]
            return FakeResp()

    phase2_eng._firecrawl_cache._store.clear()
    monkeypatch.setenv("FIRECRAWL_API_KEY", "test-fc-key")
    monkeypatch.setattr(httpx, "AsyncClient", FakeClient)

    overrides, is_live, urls = asyncio.run(
        phase2_eng._fetch_firecrawl_mandi_prices(load_crop("onion"), "onion", "nashik")
    )
    assert "-site:facebook.com" in captured["query"]
    assert "-site:instagram.com" in captured["query"]
    assert "-site:youtube.com" in captured["query"]
    assert is_live is True
    assert overrides == {"Lasalgaon APMC": 2350.0}
    assert urls == ["https://agmarknet.gov.in/onion"]


def test_mandi_comparison_ranges_and_home_diff():
    from app.core.loader import load_crop, load_districts, load_mandi_history
    from app.engines.phase2 import _extract_mandi_ranges_from_text, build_mandi_advisor

    sample_md = """
    Lasalgaon APMC Onion Min: ₹1,850 Max: ₹2,350 Modal: ₹2,150.
    Nashik APMC Onion Min: ₹2,500 Max: ₹1,900 Modal: ₹2,040.
    """
    ranges = _extract_mandi_ranges_from_text(
        sample_md,
        ["Lasalgaon APMC", "Pimpalgaon Baswant APMC", "Nashik APMC"],
        "onion",
    )
    assert ranges == {"Lasalgaon APMC": (1850.0, 2350.0)}

    advisor = build_mandi_advisor(
        crop_cfg=load_crop("onion"),
        districts_cfg=load_districts(),
        mandi_history_cfg=load_mandi_history(),
        crop_id="onion",
        district="nashik",
        lat=19.9975,
        lon=73.7898,
        month=7,
        live_prices={"Lasalgaon APMC": 2400.0},
        live_ranges=ranges,
        firecrawl_live=True,
    )
    assert advisor.home_mandi_name == "Nashik APMC"
    assert advisor.best_modal_mandi is not None
    assert advisor.best_modal_mandi.name == "Lasalgaon APMC"
    assert advisor.best_modal_mandi.min_price_per_qtl_inr == 1850.0
    assert advisor.best_modal_mandi.max_price_per_qtl_inr == 2350.0
    assert advisor.best_modal_mandi.diff_vs_home_inr == 360.0
    assert advisor.best_modal_mandi.diff_vs_home_pct == 17.6
    assert advisor.best_modal_mandi.vs_seasonal_avg_pct is not None


def test_data_gov_mandi_prices_override_and_extra_markets():
    from app.core.loader import load_crop, load_districts, load_mandi_history
    from app.engines.phase2 import _parse_data_gov_records, build_mandi_advisor

    raw_records = [
        # Valid record overriding Lasalgaon APMC
        {
            "state": "Maharashtra",
            "district": "Nashik",
            "market": "Lasalgaon",
            "commodity": "Onion",
            "variety": "Red",
            "arrival_date": "26/12/2026",
            "min_price": "1900",
            "max_price": "2450",
            "modal_price": "2250",
        },
        # Duplicate market with lower modal on same date (should be skipped)
        {
            "state": "Maharashtra",
            "district": "Nashik",
            "market": "Lasalgaon",
            "commodity": "Onion",
            "variety": "Pole",
            "arrival_date": "26/12/2026",
            "min_price": "1700",
            "max_price": "2100",
            "modal_price": "1950",
        },
        # Extra reporting APMC in supported district
        {
            "state": "Maharashtra",
            "district": "Nashik",
            "market": "Malegaon",
            "commodity": "Onion",
            "variety": "Local",
            "arrival_date": "26/12/2026",
            "min_price": "1800",
            "max_price": "2380",
            "modal_price": "2300",
        },
        # Unsupported district (should be filtered out)
        {
            "state": "Maharashtra",
            "district": "Pune",
            "market": "Pune",
            "commodity": "Onion",
            "modal_price": "2500",
        },
        # Outlier modal price (should be rejected)
        {
            "state": "Maharashtra",
            "district": "Dhule",
            "market": "Dhule",
            "commodity": "Onion",
            "modal_price": "999999",
        },
    ]

    parsed = _parse_data_gov_records(raw_records, "onion")
    assert len(parsed) == 2

    advisor = build_mandi_advisor(
        crop_cfg=load_crop("onion"),
        districts_cfg=load_districts(),
        mandi_history_cfg=load_mandi_history(),
        crop_id="onion",
        district="nashik",
        lat=19.9975,
        lon=73.7898,
        month=7,
        data_gov_records=parsed,
    )
    assert advisor.data_gov_live is True
    assert advisor.best_modal_mandi is not None
    assert advisor.best_modal_mandi.name == "Malegaon APMC"
    assert advisor.best_modal_mandi.price_source == "data_gov_live"
    assert advisor.best_modal_mandi.variety == "Local"
    assert advisor.best_modal_mandi.arrival_date == "26/12/2026"
    lasalgaon = next(m for m in advisor.mandis if m.name == "Lasalgaon APMC")
    assert lasalgaon.modal_price_per_qtl_inr == 2250.0
    assert lasalgaon.min_price_per_qtl_inr == 1900.0
    assert lasalgaon.max_price_per_qtl_inr == 2450.0
    assert "data.gov.in Agmarknet Live API" in advisor.trust.source


def test_disease_scan_lang_passed_to_gemini_vision(monkeypatch):
    import asyncio
    import json as json_mod
    import httpx
    from app.core.loader import load_crop, load_districts
    from app.engines import phase2 as phase2_eng
    from app.schemas.phase2 import DiseaseScanRequest

    captured = {}

    class FakeResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": json_mod.dumps(
                                        {
                                            "is_plant_or_crop": False,
                                            "image_status": "not_a_crop_image",
                                            "reason": "हा पिकाचा फोटो नाही.",
                                            "matches": [],
                                        },
                                        ensure_ascii=False,
                                    )
                                }
                            ]
                        }
                    }
                ]
            }

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, json=None):
            captured["prompt"] = json["contents"][0]["parts"][0]["text"]
            return FakeResp()

    monkeypatch.setenv("GEMINI_API_KEY", "test-gem-key")
    monkeypatch.setattr(httpx, "AsyncClient", FakeClient)

    res = asyncio.run(
        phase2_eng.scan_crop_disease(
            load_crop("onion"),
            load_districts(),
            DiseaseScanRequest(crop_id="onion", district="nashik", lang="mr", image_base64="ZmFrZQ=="),
        )
    )
    assert "Marathi" in captured["prompt"]
    assert res.image_feedback == "हा पिकाचा फोटो नाही."


def test_diary_estimate_computes_cost_and_profit_per_acre():
    resp = client.post(
        "/api/v1/diary/estimate",
        json={
            "crop_id": "cotton",
            "area_acres": 2.0,
            "entries": [
                {"log_date": "2026-06-15", "category": "seed", "item_name": "Bt Cotton Seed", "cost_inr": 3200},
                {"log_date": "2026-07-05", "category": "fertilizer", "item_name": "10:26:26 Complex", "cost_inr": 4400},
                {"log_date": "2026-08-10", "category": "labor", "item_name": "Weeding", "cost_inr": 2400},
            ],
            "expected_yield_qtl": 14.0,
            "expected_price_per_qtl_inr": 7000.0,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_cost_inr"] == 10000.0
    assert data["cost_per_acre_inr"] == 5000.0
    assert data["expected_revenue_inr"] == 98000.0
    assert data["expected_profit_inr"] == 88000.0
    assert data["expected_profit_per_acre_inr"] == 44000.0
    assert data["cost_by_category"]["seed"] == 3200.0


def test_schemes_filtering_by_district_and_crop():
    resp = client.get("/api/v1/schemes", params={"district": "jalgaon", "crop_id": "banana"})
    assert resp.status_code == 200
    data = resp.json()
    ids = {s["id"] for s in data["schemes"]}
    assert "pm-kisan" in ids
    assert "pmfby-maharashtra" in ids
    assert "bhausaheb-fundkar-horticulture" in ids
    assert "mahadbt-onion-chawl" not in ids
    for s in data["schemes"]:
        assert s["summary_en"] and s["summary_mr"] and s["summary_hi"]


def test_farm_context_no_soil_health_card_wording():
    resp = client.post(
        "/api/v1/farm/context",
        json={
            "district": "nashik",
            "taluka": "niphad",
            "crop_id": "onion",
            "area_value": 2,
            "area_unit": "acre",
        },
    )
    assert resp.status_code == 200
    fert = resp.json()["fertilizer"]
    assert "soil health card" not in fert["note"].lower()
    assert "soil health card" not in (fert["trust"].get("note") or "").lower()
    assert "soil_health_card=missing" not in fert["trust"]["data_used"]
