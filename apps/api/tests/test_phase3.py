from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_whatsapp_webhook_verification(monkeypatch):
    monkeypatch.setenv("WHATSAPP_VERIFY_TOKEN", "krishiwindow-verify")
    ok = client.get(
        "/api/v1/whatsapp/webhook",
        params={
            "hub.mode": "subscribe",
            "hub.verify_token": "krishiwindow-verify",
            "hub.challenge": "123456",
        },
    )
    assert ok.status_code == 200
    assert ok.text == "123456"

    bad = client.get(
        "/api/v1/whatsapp/webhook",
        params={"hub.mode": "subscribe", "hub.verify_token": "wrong", "hub.challenge": "123456"},
    )
    assert bad.status_code == 403


def test_whatsapp_simulate_routes_mandi_and_disease():
    mandi_res = client.post(
        "/api/v1/whatsapp/simulate",
        json={
            "from_number": "+919876543210",
            "district": "nashik",
            "crop_id": "onion",
            "lang": "mr",
            "message_text": "कांदा भाव काय आहे?",
        },
    )
    assert mandi_res.status_code == 200
    body = mandi_res.json()
    assert body["intent"] == "mandi"
    assert "₹" in body["reply_text"]

    dis_res = client.post(
        "/api/v1/whatsapp/simulate",
        json={
            "from_number": "+919876543210",
            "district": "dhule",
            "crop_id": "cotton",
            "lang": "en",
            "message_text": "Seeing rosette flowers and pink larvae in boll",
        },
    )
    assert dis_res.status_code == 200
    dis_body = dis_res.json()
    assert dis_body["intent"] == "disease"
    assert "Pink Bollworm" in dis_body["reply_text"]
    assert "Krishi Vigyan Kendra" in dis_body["kvk_contact"]


def test_voice_synthesize_fallback_without_bhashini_key():
    res = client.post(
        "/api/v1/voice/synthesize",
        json={"text": "कांदा काढणीपूर्वी पाऊस अपेक्षित आहे.", "lang": "mr"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["provider"] == "browser_tts_fallback"
    assert data["fallback_text"] == "कांदा काढणीपूर्वी पाऊस अपेक्षित आहे."
