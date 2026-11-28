"""
Central Crop Canonicalization and Compatibility Utility.
Ensures consistent mappings between:
- Farmer crop records (Commodity, Custom Plot Name, Variety)
- Crop recommendation model
- Fertilizer advisor model (Crop_Type categorical encoder)
- Disease detection model (38 classes / 14 plant species)
- AGMARKNET mandi market commodities
- Copilot context
"""

import re
from typing import Dict, Any, List, Optional, Tuple

# 14 plant species supported by the 38-class ResNet50 PlantVillage model
DISEASE_MODEL_SUPPORTED_SPECIES = {
    "apple": "Apple",
    "blueberry": "Blueberry",
    "cherry": "Cherry_(including_sour)",
    "corn": "Corn_(maize)",
    "maize": "Corn_(maize)",
    "grape": "Grape",
    "orange": "Orange",
    "peach": "Peach",
    "pepper": "Pepper,_bell",
    "capsicum": "Pepper,_bell",
    "potato": "Potato",
    "raspberry": "Raspberry",
    "soybean": "Soybean",
    "squash": "Squash",
    "strawberry": "Strawberry",
    "tomato": "Tomato"
}

# Categorical crop types accepted by the trained Fertilizer Random Forest / Decision Tree model
FERTILIZER_MODEL_CROP_TYPES = {
    "wheat": "wheat",
    "rice": "rice",
    "paddy": "rice",
    "dhan": "rice",
    "maize": "maize",
    "corn": "maize",
    "sugarcane": "sugarcane",
    "ganna": "sugarcane",
    "cotton": "cotton",
    "kapas": "cotton",
    "groundnut": "groundnut",
    "peanut": "groundnut",
    "moongphali": "groundnut",
    "mustard": "oil seeds",
    "sarson": "oil seeds",
    "oil seeds": "oil seeds",
    "oilseeds": "oil seeds",
    "tobacco": "tobacco",
    "millets": "millets",
    "bajra": "millets",
    "jowar": "millets",
    "pulses": "pulses",
    "gram": "pulses",
    "chana": "pulses",
    "moong": "pulses",
    "urad": "pulses",
    "barley": "barley",
    "jau": "barley"
}

# Standard AGMARKNET commodity names for live Mandi Price querying
AGMARKNET_COMMODITY_MAPPINGS = {
    "wheat": "Wheat",
    "gehun": "Wheat",
    "rice": "Paddy(Dhan)(Common)",
    "paddy": "Paddy(Dhan)(Common)",
    "dhan": "Paddy(Dhan)(Common)",
    "mustard": "Mustard",
    "sarson": "Mustard",
    "cotton": "Cotton",
    "kapas": "Cotton",
    "maize": "Maize",
    "makka": "Maize",
    "corn": "Maize",
    "gram": "Gram Raw(Chhana)",
    "chana": "Gram Raw(Chhana)",
    "tomato": "Tomato",
    "tamatar": "Tomato",
    "potato": "Potato",
    "aloo": "Potato",
    "onion": "Onion",
    "pyaz": "Onion",
    "soybean": "Soyabean",
    "groundnut": "Groundnut",
    "moongphali": "Groundnut",
    "sugarcane": "Sugarcane",
    "ganna": "Sugarcane",
    "barley": "Barley (Jau)",
    "bajra": "Bajra(Pearl Millet/Cumbu)",
    "jowar": "Jowar(Sorghum)",
    "arhar": "Arhar (Tur/Red Gram)(Whole)",
    "tur": "Arhar (Tur/Red Gram)(Whole)"
}


def canonicalize_crop_name(name_or_commodity: str) -> str:
    """
    Strips noise words (e.g. 'Field', 'Plot', 'North', 'Hybrid') and returns
    the recognized base agricultural commodity name in Title Case.
    """
    if not name_or_commodity:
        return "Wheat"

    raw = str(name_or_commodity).strip()
    clean = re.sub(r"(?i)\b(plot|field|farm|block|crop|my|var|variety|hybrid|desi|organic)\b", "", raw).strip()
    words = clean.split()
    target = words[0] if words else raw
    low = target.lower()

    if any(k in low for k in ["wheat", "gehu", "गेंहू", "गेहूं"]):
        return "Wheat"
    if any(k in low for k in ["rice", "paddy", "dhan", "चावल", "धान"]):
        return "Rice"
    if any(k in low for k in ["mustard", "sarson", "सरसों", "राई"]):
        return "Mustard"
    if any(k in low for k in ["maize", "corn", "makka", "मक्का"]):
        return "Maize"
    if any(k in low for k in ["cotton", "kapas", "कपास"]):
        return "Cotton"
    if any(k in low for k in ["sugarcane", "ganna", "गन्ना"]):
        return "Sugarcane"
    if any(k in low for k in ["tomato", "tamatar", "टमाटर"]):
        return "Tomato"
    if any(k in low for k in ["potato", "aloo", "alu", "आलू"]):
        return "Potato"
    if any(k in low for k in ["soybean", "soya", "सोयाबीन"]):
        return "Soybean"
    if any(k in low for k in ["groundnut", "peanut", "moongphali", "मूंगफली"]):
        return "Groundnut"
    if any(k in low for k in ["gram", "chana", "चना"]):
        return "Gram"
    if any(k in low for k in ["onion", "pyaz", "प्याज"]):
        return "Onion"

    return raw.title()


def get_fertilizer_crop_type(crop_name: str) -> str:
    """
    Maps a crop name or commodity to the string expected by the fertilizer ML model.
    Falls back gracefully to 'wheat' if not directly mapped.
    """
    canon = canonicalize_crop_name(crop_name).lower()
    return FERTILIZER_MODEL_CROP_TYPES.get(canon, "wheat")


normalize_fertilizer_crop = get_fertilizer_crop_type


def get_agmarknet_commodity(crop_name: str) -> str:
    """
    Maps crop name to official AGMARKNET commodity nomenclature.
    """
    canon = canonicalize_crop_name(crop_name).lower()
    return AGMARKNET_COMMODITY_MAPPINGS.get(canon, canonicalize_crop_name(crop_name))


def check_disease_support(crop_name: str) -> Tuple[bool, Optional[str]]:
    """
    Verifies if a crop is in the 14 species supported by the 38-class ResNet50 model.
    Returns (is_supported, advisory_note).
    """
    canon = canonicalize_crop_name(crop_name).lower()
    species = DISEASE_MODEL_SUPPORTED_SPECIES.get(canon)

    if species:
        return True, None

    note = (
        f"Notice: The pretrained ResNet50 model specializes in 14 species "
        f"(Apple, Corn, Grape, Potato, Tomato, Pepper, etc.). '{crop_name}' is not in the primary training classes. "
        f"Leaf symptom analysis will proceed, but field diagnosis should be verified with a local agricultural officer."
    )
    return False, note


def is_spray_suitable(temp_c: float = 25.0, rain_mm: float = 0.0, alert_str: str = "Normal") -> Tuple[str, str, str]:
    """
    Evaluates meteorological spray window suitability based on temperature, rainfall, and IMD alerts.
    Returns (suitability_status, summary_headline, technical_reason).
    """
    alert_lower = (alert_str or "").lower()
    has_storm_wind = any(w in alert_lower for w in ["storm", "wind", "cyclone", "gale", "thunderstorm"])

    if rain_mm > 2.0:
        return (
            "UNSUITABLE",
            f"Rain Expected ({rain_mm} mm) — Delay Chemical Spraying",
            "Rainfall will dilute or wash off chemical solutions before plant uptake, leading to wasted inputs and waterway runoff."
        )
    if has_storm_wind:
        return (
            "UNSUITABLE",
            "High Wind / Storm Alert — Drift Risk",
            "Turbulent wind causes severe droplet drift, reducing target coverage and posing hazards to adjacent fields."
        )
    if temp_c > 35.0:
        return (
            "CAUTION",
            f"High Heat ({temp_c}°C) — Evaporation Hazard",
            "Extreme heat accelerates droplet evaporation and may cause foliar burn. Schedule spraying strictly between 6:00 AM – 8:00 AM or after 5:00 PM."
        )
    return (
        "SUITABLE",
        "Favorable weather window for pesticide or foliar nutrient application.",
        "Calm winds and no immediate rain threat enable optimum leaf adhesion and chemical absorption."
    )


def get_crop_stage_spray_guidance(crop_name: str, growth_stage: str) -> str:
    """
    Returns agronomic spraying guidance tailored to crop species and current phenological growth stage.
    """
    stage = (growth_stage or "").lower()
    if any(k in stage for k in ["flower", "bloom", "anthesis"]):
        return (
            f"⚠️ Flowering Stage Notice for {crop_name} (Pollinator Protection): "
            "During flowering, avoid broad-spectrum insecticides to protect bees and other beneficial pollinators. "
            "If spraying is critical, apply strictly during late twilight using bee-safe formulations."
        )
    if any(k in stage for k in ["mature", "ripen", "harvest", "cutting"]):
        return (
            f"⏱️ Ripening Stage Notice for {crop_name} (Pre-Harvest Interval): "
            "Observe mandatory pre-harvest interval (PHI) for all chemical applications to ensure zero pesticide residues at cutting."
        )
    if any(k in stage for k in ["sow", "seedling", "germinat"]):
        return (
            f"🌱 Seedling Protection for {crop_name}: "
            "Tender young foliage is highly sensitive to chemical scorch. Dilute foliar applications appropriately."
        )
    return (
        f"🌿 Vegetative Growth Guidance for {crop_name}: "
        "Ideal developmental stage for foliar micronutrients (Zinc, Boron) and prophylactic bio-fungicide sprays before canopy closure."
    )
