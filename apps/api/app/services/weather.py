from datetime import datetime, timedelta, timezone
from typing import Any
import httpx

from app.core.validation import TTLCache

_weather_cache = TTLCache()
OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
NASA_POWER_URL = "https://power.larc.nasa.gov/api/temporal/daily/point"


async def fetch_open_meteo(latitude: float, longitude: float) -> dict[str, Any]:
    cache_key = f"weather:{round(latitude, 2)}:{round(longitude, 2)}"
    cached = _weather_cache.get(cache_key)
    if cached is not None:
        return cached

    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,wind_speed_10m",
        "daily": "temperature_2m_max,precipitation_sum,wind_speed_10m_max",
        "forecast_days": 3,
        "timezone": "Asia/Kolkata",
    }

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(OPEN_METEO_URL, params=params)
            resp.raise_for_status()
            data = resp.json()

        daily = data.get("daily", {})
        current = data.get("current", {})
        temps = [t for t in daily.get("temperature_2m_max", []) if t is not None]
        rains = [r for r in daily.get("precipitation_sum", []) if r is not None]
        winds = [w for w in daily.get("wind_speed_10m_max", []) if w is not None]

        result = {
            "latitude": latitude,
            "longitude": longitude,
            "current_temp_c": current.get("temperature_2m"),
            "max_temp_next_3d_c": max(temps) if temps else None,
            "rain_next_72h_mm": round(sum(rains), 2) if rains else None,
            "max_wind_kmh": max(winds) if winds else current.get("wind_speed_10m"),
            "source": "Open-Meteo API (keyless)",
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "is_live": True,
            "note": None,
        }
        _weather_cache.set(cache_key, result, ttl_seconds=1800)
        return result
    except Exception as exc:
        # Missing data stays missing — never fabricate weather numbers
        return {
            "latitude": latitude,
            "longitude": longitude,
            "current_temp_c": None,
            "max_temp_next_3d_c": None,
            "rain_next_72h_mm": None,
            "max_wind_kmh": None,
            "source": "Open-Meteo API (unavailable)",
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "is_live": False,
            "note": f"Weather service unreachable ({type(exc).__name__}); showing offline/cached state without fabricated values.",
        }


async def fetch_nasa_power_history(latitude: float, longitude: float) -> dict[str, Any]:
    """Fetch 30-day historical temperature and rainfall from keyless NASA POWER API."""
    cache_key = f"nasa_power:{round(latitude, 2)}:{round(longitude, 2)}"
    cached = _weather_cache.get(cache_key)
    if cached is not None:
        return cached

    end_dt = datetime.now(timezone.utc).date() - timedelta(days=2)
    start_dt = end_dt - timedelta(days=30)
    params = {
        "parameters": "T2M,PRECTOTCORR",
        "community": "AG",
        "longitude": round(longitude, 4),
        "latitude": round(latitude, 4),
        "start": start_dt.strftime("%Y%m%d"),
        "end": end_dt.strftime("%Y%m%d"),
        "format": "JSON",
    }

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.get(NASA_POWER_URL, params=params)
            resp.raise_for_status()
            data = resp.json()

        param_data = data.get("properties", {}).get("parameter", {})
        temps = [v for v in param_data.get("T2M", {}).values() if v is not None and v > -900]
        rains = [v for v in param_data.get("PRECTOTCORR", {}).values() if v is not None and v >= 0]

        result = {
            "hist_30d_avg_temp_c": round(sum(temps) / len(temps), 1) if temps else None,
            "hist_30d_rain_mm": round(sum(rains), 1) if rains else None,
            "is_live": bool(temps or rains),
        }
        _weather_cache.set(cache_key, result, ttl_seconds=21600)
        return result
    except Exception:
        return {"hist_30d_avg_temp_c": None, "hist_30d_rain_mm": None, "is_live": False}
