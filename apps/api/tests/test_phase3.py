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
    assert data["provider"] in ("edge_tts", "browser_tts_fallback")
    assert data["fallback_text"] == "कांदा काढणीपूर्वी पाऊस अपेक्षित आहे."


def _parse_sse(raw: str) -> list[tuple[str, dict]]:
    import json

    events = []
    for block in raw.strip().split("\n\n"):
        event_name = ""
        data_line = ""
        for line in block.splitlines():
            if line.startswith("event:"):
                event_name = line[6:].strip()
            elif line.startswith("data:"):
                data_line = line[5:].strip()
        if event_name and data_line:
            events.append((event_name, json.loads(data_line)))
    return events


def test_chat_stream_ui_command_is_deterministic(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    res = client.post(
        "/api/v1/chat/stream",
        json={
            "district": "nashik",
            "crop_id": "onion",
            "lang": "mr",
            "message_text": "मंडी उघडा",
        },
    )
    assert res.status_code == 200
    events = _parse_sse(res.text)
    assert events[0] == ("action", {"action": "navigate_tab", "action_params": {"tab": "mandi"}})
    deltas = "".join(data["text"] for ev, data in events if ev == "delta")
    assert "बाजारभाव सल्लागार" in deltas
    done = next(data for ev, data in events if ev == "done")
    assert done["intent"] == "navigation"


def test_chat_stream_marathi_advisory_fallback_and_gemini(monkeypatch):
    # 1. Without GEMINI_API_KEY -> immediate deterministic fallback
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    fallback_res = client.post(
        "/api/v1/chat/stream",
        json={
            "district": "nashik",
            "crop_id": "onion",
            "lang": "mr",
            "message_text": "कांदा भाव काय आहे?",
        },
    )
    assert fallback_res.status_code == 200
    fb_events = _parse_sse(fallback_res.text)
    fb_text = "".join(data["text"] for ev, data in fb_events if ev == "delta")
    assert "₹" in fb_text
    assert next(data for ev, data in fb_events if ev == "done")["intent"] == "mandi"

    # 2. With GEMINI_API_KEY -> passes VERIFIED FARM DATA into prompt and strips **
    import json
    import httpx

    captured_prompt = {}

    class FakeStreamResponse:
        def raise_for_status(self):
            return None

        async def aiter_lines(self):
            chunk = {"candidates": [{"content": {"parts": [{"text": "नमस्कार शेतकरी मित्र! **लासलगाव** मंडीमध्ये भाव ₹1800/क्विंटल आहे."}]}}]}
            yield f"data: {json.dumps(chunk, ensure_ascii=False)}"
            yield "data: [DONE]"

    class FakeStreamCtx:
        async def __aenter__(self):
            return FakeStreamResponse()

        async def __aexit__(self, *args):
            return False

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        def stream(self, method, url, json=None):
            captured_prompt["text"] = json["contents"][0]["parts"][0]["text"]
            return FakeStreamCtx()

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)

    gem_res = client.post(
        "/api/v1/chat/stream",
        json={
            "district": "nashik",
            "crop_id": "onion",
            "lang": "mr",
            "message_text": "कांदा भाव काय आहे?",
        },
    )
    assert gem_res.status_code == 200
    gem_events = _parse_sse(gem_res.text)
    gem_text = "".join(data["text"] for ev, data in gem_events if ev == "delta")
    assert "**" not in gem_text
    assert "नमस्कार शेतकरी मित्र!" in gem_text
    assert "VERIFIED FARM DATA:" in captured_prompt["text"]
    assert "₹" in captured_prompt["text"]
    assert next(data for ev, data in gem_events if ev == "done")["intent"] == "mandi"
