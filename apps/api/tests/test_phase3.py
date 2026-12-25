import json
import httpx
from fastapi.testclient import TestClient

from app.engines.chat import _build_gemini_prompt
from app.main import app
from app.schemas.phase3 import ChatTurnRequest

client = TestClient(app)


def test_whatsapp_routes_removed():
    assert client.get("/api/v1/whatsapp/webhook").status_code == 404
    assert client.post("/api/v1/whatsapp/simulate", json={}).status_code == 404


def test_chat_turn_routes_mandi_disease_and_live_sync(monkeypatch):
    from app.engines import chat as chat_eng

    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("FIRECRAWL_API_KEY", raising=False)

    called_live = {"count": 0}
    orig_get_live = chat_eng.get_live_mandi_advisor

    async def spy_get_live(*args, **kwargs):
        called_live["count"] += 1
        return await orig_get_live(*args, **kwargs)

    monkeypatch.setattr(chat_eng, "get_live_mandi_advisor", spy_get_live)

    mandi_res = client.post(
        "/api/v1/chat/turn",
        json={
            "district": "nashik",
            "crop_id": "onion",
            "lang": "mr",
            "message_text": "कांदा भाव काय आहे?",
        },
    )
    assert mandi_res.status_code == 200
    assert called_live["count"] == 1
    body = mandi_res.json()
    assert body["intent"] == "mandi"
    assert "₹" in body["reply_text"]

    dis_res = client.post(
        "/api/v1/chat/turn",
        json={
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


def test_chat_turn_voice_actions_tasks_mandi_filter_and_diary(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("FIRECRAWL_API_KEY", raising=False)

    task_cases = [
        ("mr", "आजचे पहिले काम पूर्ण झाले आहे", 0),
        ("mr", "पहिले काम पूर्ण", 0),
        ("en", "Mark first task done", 0),
        ("en", "first task done", 0),
        ("en", "task 1", 0),
        ("hi", "पहला काम", 0),
        ("mr", "दुसरे काम", 1),
        ("en", "second task", 1),
    ]
    for lang, text, expected_idx in task_cases:
        res = client.post(
            "/api/v1/chat/turn",
            json={"district": "nashik", "crop_id": "onion", "lang": lang, "message_text": text},
        )
        assert res.status_code == 200
        data = res.json()
        assert data["action"] == "toggle_task", f"failed for {text}: {data}"
        assert data["action_params"] == {"task_index": expected_idx}

    # Voice mandi filter must win over navigate_tab
    mandi_filter = client.post(
        "/api/v1/chat/turn",
        json={
            "district": "nashik",
            "crop_id": "onion",
            "lang": "mr",
            "message_text": "कापूस धुळे बाजारभाव दाखव",
        },
    )
    assert mandi_filter.status_code == 200
    mf_data = mandi_filter.json()
    assert mf_data["intent"] == "mandi"
    assert mf_data["action"] == "set_mandi_filter"
    assert mf_data["action_params"] == {"crop_id": "cotton", "district": "dhule"}

    # Diary categories must always be valid DiaryCategory values accepted by /api/v1/diary/estimate
    for msg, expected_cat in [
        ("कांदा विक्री 15000 नोंदवा", "harvest"),
        ("इतर खर्च 500 नोंदवा", "labor"),
    ]:
        diary_turn = client.post(
            "/api/v1/chat/turn",
            json={"district": "nashik", "crop_id": "onion", "lang": "mr", "message_text": msg},
        )
        assert diary_turn.status_code == 200
        dt_data = diary_turn.json()
        assert dt_data["action"] == "add_diary_entry"
        assert dt_data["action_params"]["category"] == expected_cat

        est = client.post(
            "/api/v1/diary/estimate",
            json={
                "crop_id": "onion",
                "area_acres": 2.0,
                "entries": [
                    {
                        "log_date": "2026-07-01",
                        "category": dt_data["action_params"]["category"],
                        "item_name": dt_data["action_params"]["item_name"],
                        "cost_inr": dt_data["action_params"]["cost_inr"],
                        "revenue_inr": dt_data["action_params"]["revenue_inr"],
                    }
                ],
            },
        )
        assert est.status_code == 200


def test_gemini_prompt_hindi_enforcement_target_crop_and_disease_boilerplate():
    req = ChatTurnRequest(district="nashik", crop_id="onion", lang="hi", message_text="धुलिया कपास मंडी भाव बताओ")
    mandi_prompt = _build_gemini_prompt(
        req,
        "hi",
        "Cotton",
        "KVK Dhule",
        verified_data="Cotton rate",
        target_crop="cotton",
        target_dist="dhule",
        intent="mandi",
    )
    assert "आहेत" in mandi_prompt
    assert "Cotton (cotton)" in mandi_prompt
    assert "district=dhule" in mandi_prompt
    assert "chemical spray dosages" not in mandi_prompt

    disease_prompt = _build_gemini_prompt(
        req,
        "hi",
        "Cotton",
        "KVK Dhule",
        verified_data="Pink bollworm",
        target_crop="cotton",
        target_dist="dhule",
        intent="disease",
    )
    assert "chemical spray dosages" in disease_prompt


def test_voice_transcribe_and_synthesize_fallbacks(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("BHASHINI_API_KEY", raising=False)

    tr_res = client.post(
        "/api/v1/voice/transcribe",
        json={"audio_base64": "ZmFrZQ==", "mime_type": "audio/webm", "lang": "mr"},
    )
    assert tr_res.status_code == 200
    tr_data = tr_res.json()
    assert tr_data["provider"] == "unavailable"
    assert tr_data["lang"] == "mr"

    res = client.post(
        "/api/v1/voice/synthesize",
        json={"text": "कांदा काढणीपूर्वी पाऊस अपेक्षित आहे.", "lang": "mr"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["provider"] in ("edge_tts", "browser_tts_fallback")
    assert data["fallback_text"] == "कांदा काढणीपूर्वी पाऊस अपेक्षित आहे."


def _parse_sse(raw: str) -> list[tuple[str, dict]]:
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
    monkeypatch.delenv("FIRECRAWL_API_KEY", raising=False)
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
