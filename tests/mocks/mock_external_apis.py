"""
Test Mock Server & Data Generators located strictly under tests/mocks/.
Used for unit and integration testing without invoking external REST APIs.
"""

MOCK_CROP_REC_RESPONSE = {
    "recommended_crop": "Tomato",
    "confidence": 0.94,
    "suitable_season": "Kharif/Rabi",
}

MOCK_DISEASE_CV_RESPONSE = {
    "disease": "Early Blight (Alternaria solani)",
    "confidence": 0.92,
    "severity": "Moderate",
    "recommended_spray": "Mancozeb 75% WP @ 2.5g/L",
}

MOCK_FERTILIZER_RESPONSE = {
    "recommended_fertilizer": "Urea + Single Super Phosphate",
    "dosage_kg_per_acre": {"n": 50, "p": 25, "k": 20},
}

MOCK_WEATHER_RESPONSE = {
    "temperature": 28.5,
    "humidity": 72,
    "rainfall_forecast_mm": 12.0,
    "condition": "Light Rain Showers",
}

MOCK_MANDI_PRICE_RESPONSE = {
    "market": "Nashik Main Mandi",
    "commodity": "Tomato",
    "modal_price": 2400.0,
    "min_price": 2100.0,
    "max_price": 2700.0,
    "date": "2026-08-01",
}
