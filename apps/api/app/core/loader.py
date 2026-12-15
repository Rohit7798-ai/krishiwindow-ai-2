from functools import lru_cache
from pathlib import Path
from typing import Any
import yaml

# Resolve repo-root/data regardless of current working directory
DATA_DIR = Path(__file__).resolve().parents[4] / "data"


@lru_cache(maxsize=1)
def load_districts() -> dict[str, Any]:
    path = DATA_DIR / "districts.yaml"
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f)["districts"]


@lru_cache(maxsize=16)
def load_crop(crop_id: str) -> dict[str, Any]:
    path = DATA_DIR / "crops" / f"{crop_id}.yaml"
    if not path.exists():
        raise FileNotFoundError(f"Crop config not found: {crop_id}")
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f)


def _load_yaml(filename: str) -> dict[str, Any]:
    path = DATA_DIR / filename
    if not path.exists():
        raise FileNotFoundError(f"Data file not found: {filename}")
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f)


@lru_cache(maxsize=1)
def load_inputs() -> dict[str, Any]:
    return _load_yaml("inputs.yaml")


@lru_cache(maxsize=1)
def load_mandi_history() -> dict[str, Any]:
    return _load_yaml("mandi_history.yaml")


@lru_cache(maxsize=1)
def load_schemes() -> list[dict[str, Any]]:
    return _load_yaml("schemes.yaml")["schemes"]
