import asyncio
import httpx
from fastapi.testclient import TestClient

from app.core.supabase_client import is_configured, save_farm_context
from app.main import app


def test_is_configured_checks_both_env_vars(monkeypatch):
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY", raising=False)
    assert is_configured() is False

    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    assert is_configured() is False

    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key")
    assert is_configured() is True


def test_save_farm_context_unconfigured_fallback(monkeypatch):
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY", raising=False)

    result = asyncio.run(save_farm_context({"crop_id": "cotton", "district": "dhule"}))
    assert result == {"persisted": False, "reason": "supabase_not_configured"}


def test_save_farm_context_postgrest_payload_formatting(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://demo.supabase.co/rest/v1/")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "secret-role-key")

    captured = {}

    class FakeResponse:
        content = b'[{"id": 1, "crop_id": "onion"}]'

        def raise_for_status(self):
            return None

        def json(self):
            return [{"id": 1, "crop_id": "onion"}]

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        async def post(self, url, json=None, headers=None):
            captured["url"] = url
            captured["json"] = json
            captured["headers"] = headers
            return FakeResponse()

    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)

    payload = {"crop_id": "onion", "district": "nashik", "area_acres": 2.0}
    result = asyncio.run(save_farm_context(payload))

    assert captured["url"] == "https://demo.supabase.co/rest/v1/farms"
    assert captured["json"] == payload
    assert captured["headers"] == {
        "apikey": "secret-role-key",
        "Authorization": "Bearer secret-role-key",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }
    assert result == {
        "persisted": True,
        "table": "farms",
        "record": {"id": 1, "crop_id": "onion"},
    }


def test_save_farm_endpoint_offline_mode(monkeypatch):
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY", raising=False)

    client = TestClient(app)
    resp = client.post(
        "/api/v1/farm/save",
        json={"crop_id": "banana", "district": "jalgaon", "area_acres": 3.5},
    )
    assert resp.status_code == 200
    assert resp.json() == {"persisted": False, "reason": "supabase_not_configured"}
