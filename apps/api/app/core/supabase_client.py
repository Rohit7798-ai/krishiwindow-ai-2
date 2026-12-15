import os
from typing import Any
import httpx


def _get_supabase_config() -> tuple[str, str]:
    url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    if url.endswith("/rest/v1"):
        url = url[: -len("/rest/v1")]
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    return url, key


def is_configured() -> bool:
    """Return True when both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set."""
    url, key = _get_supabase_config()
    return bool(url and key)


async def save_farm_context(
    payload: dict[str, Any],
    table: str = "farms",
) -> dict[str, Any]:
    """Persist farm context to Supabase PostgREST, or return a clean offline fallback."""
    url, key = _get_supabase_config()
    if not (url and key):
        return {"persisted": False, "reason": "supabase_not_configured"}

    endpoint = f"{url.rstrip('/')}/rest/v1/{table}"
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.post(endpoint, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json() if resp.content else None
        record = data[0] if isinstance(data, list) and data else data
        return {"persisted": True, "table": table, "record": record}
    except Exception as exc:
        # Offline/local mode must never fail when Supabase is unreachable
        return {
            "persisted": False,
            "reason": "supabase_request_failed",
            "detail": f"{type(exc).__name__}: {exc}",
        }
