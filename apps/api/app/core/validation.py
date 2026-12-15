from datetime import datetime, timedelta, timezone
from typing import Any, Optional


# Sanity bounds for scraped/external agricultural prices (INR per kg or quintal)
PRICE_SANITY_BOUNDS_INR_PER_KG: dict[str, tuple[float, float]] = {
    "onion": (1.0, 200.0),
    "cotton": (20.0, 250.0),
    "banana": (2.0, 120.0),
}

# Sanity bounds for non-subsidized agricultural inputs (INR per retail unit/bag/bottle)
INPUT_PRICE_SANITY_BOUNDS_INR: dict[str, tuple[float, float]] = {
    "complex_npk": (500.0, 4000.0),
    "water_soluble": (800.0, 6000.0),
    "micronutrient": (100.0, 3000.0),
    "bio_fertilizer": (50.0, 2000.0),
    "pesticide": (100.0, 5000.0),
}


def validate_price_per_kg(crop_id: str, price_inr: float) -> tuple[bool, Optional[str]]:
    if price_inr <= 0:
        return False, "Price must be positive"
    bounds = PRICE_SANITY_BOUNDS_INR_PER_KG.get(crop_id)
    if bounds:
        low, high = bounds
        if price_inr < low or price_inr > high:
            return False, f"Price ₹{price_inr}/kg outside sanity bounds [₹{low}, ₹{high}]"
    return True, None


def validate_price_per_qtl(crop_id: str, price_qtl_inr: float) -> tuple[bool, Optional[str]]:
    """Validate quintal mandi price (1 quintal = 100 kg) against per-kg sanity bounds."""
    return validate_price_per_kg(crop_id, price_qtl_inr / 100.0)


def validate_input_price_inr(category: str, price_inr: float) -> tuple[bool, Optional[str]]:
    if price_inr <= 0:
        return False, "Input price must be positive"
    bounds = INPUT_PRICE_SANITY_BOUNDS_INR.get(category)
    if bounds:
        low, high = bounds
        if price_inr < low or price_inr > high:
            return False, f"Input price ₹{price_inr} outside sanity bounds [₹{low}, ₹{high}] for {category}"
    return True, None


class TTLCache:
    """In-memory TTL cache for external API calls (Open-Meteo, Firecrawl)."""

    def __init__(self) -> None:
        self._store: dict[str, tuple[datetime, Any]] = {}

    def get(self, key: str) -> Optional[Any]:
        entry = self._store.get(key)
        if not entry:
            return None
        expires_at, value = entry
        if datetime.now(timezone.utc) >= expires_at:
            self._store.pop(key, None)
            return None
        return value

    def set(self, key: str, value: Any, ttl_seconds: int) -> None:
        expires_at = datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)
        self._store[key] = (expires_at, value)
