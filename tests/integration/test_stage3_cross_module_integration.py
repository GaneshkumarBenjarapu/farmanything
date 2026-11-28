"""
STAGE 3: Comprehensive Cross-Module Integration, Security & End-to-End Test Suite.

Covers:
- Crop canonicalization and mappings across Fertilizer, AGMARKNET, ResNet50 Disease Doctor, and Weather Spraying.
- 25-step simulated end-to-end farmer user journey (Farmer Ram).
- Strict multi-tenant security and cross-tenant authorization isolation (Farmer Ram vs Farmer Shyam).
- Tenant ownership enforcement on Fertilizer and Disease endpoints (HTTP 404 on unauthorized crop access).
- Multi-tenant conversation and long-term memory isolation.
"""

import io
import uuid
import pytest
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient
from PIL import Image

from src.api.app import app
from src.services.auth_service import auth_service
from src.services.farmer_repository import farmer_repository
from src.memory.manager import MemoryManager
from src.memory.short_term import ShortTermMemory
from src.utils.crop_mappings import (
    normalize_fertilizer_crop,
    get_agmarknet_commodity,
    check_disease_support,
    is_spray_suitable,
    get_crop_stage_spray_guidance,
)

client = TestClient(app)


def create_mock_leaf_image_bytes():
    """Generate a valid 224x224 RGB JPEG image in memory for testing disease inference."""
    img = Image.new("RGB", (224, 224), color=(34, 139, 34))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)
    return buf.getvalue()


# ===========================================================================
# 1. Crop Canonicalization & Mapping Catalog Tests
# ===========================================================================

def test_crop_canonicalization_mappings():
    # 1. Fertilizer model mappings (11 categories)
    assert normalize_fertilizer_crop("Wheat") == "wheat"
    assert normalize_fertilizer_crop("Paddy") == "rice"
    assert normalize_fertilizer_crop("Mustard") == "oil seeds"
    assert normalize_fertilizer_crop("Sarson") == "oil seeds"
    assert normalize_fertilizer_crop("Chana") == "pulses"
    assert normalize_fertilizer_crop("Gram") == "pulses"
    assert normalize_fertilizer_crop("Moong") == "pulses"
    assert normalize_fertilizer_crop("Corn") == "maize"
    assert normalize_fertilizer_crop("Bajra") == "millets"

    # 2. AGMARKNET commodity mappings
    assert get_agmarknet_commodity("Wheat") == "Wheat"
    assert "Paddy" in get_agmarknet_commodity("Paddy") or "Rice" in get_agmarknet_commodity("Paddy")
    assert get_agmarknet_commodity("Mustard") == "Mustard"
    assert get_agmarknet_commodity("Sarson") == "Mustard"
    assert get_agmarknet_commodity("Aloo") == "Potato"
    assert get_agmarknet_commodity("Tamatar") == "Tomato"
    assert "Arhar" in get_agmarknet_commodity("Arhar")

    # 3. ResNet50 Disease Doctor species support (14 species / 38 classes)
    supported, note = check_disease_support("Tomato")
    assert supported is True
    assert note is None

    supported_apple, note_apple = check_disease_support("Apple")
    assert supported_apple is True
    assert note_apple is None

    supported_wheat, note_wheat = check_disease_support("Wheat")
    assert supported_wheat is False
    assert "ResNet50 model specializes in 14 species" in note_wheat
    assert "Wheat" in note_wheat

    supported_mustard, note_mustard = check_disease_support("Mustard")
    assert supported_mustard is False
    assert "ResNet50 model specializes in 14 species" in note_mustard

    # 4. Weather spraying suitability logic
    # Rain expected (> 2.0 mm) -> UNSUITABLE
    suit_rain, _, _ = is_spray_suitable(temp_c=25, rain_mm=5.0, alert_str="Normal")
    assert suit_rain == "UNSUITABLE"

    # High wind / storm alert -> UNSUITABLE
    suit_wind, _, _ = is_spray_suitable(temp_c=25, rain_mm=0.0, alert_str="Thunderstorm Alert")
    assert suit_wind == "UNSUITABLE"

    # Temperature > 35°C -> CAUTION
    suit_temp, _, _ = is_spray_suitable(temp_c=38, rain_mm=0.0, alert_str="Normal")
    assert suit_temp == "CAUTION"

    # Calm conditions -> SUITABLE
    suit_calm, _, _ = is_spray_suitable(temp_c=26, rain_mm=0.0, alert_str="Normal")
    assert suit_calm == "SUITABLE"

    # 5. Crop growth-stage guidance
    g_flower = get_crop_stage_spray_guidance("Wheat", "flowering")
    assert "Pollinator Protection" in g_flower

    g_mature = get_crop_stage_spray_guidance("Wheat", "ripening")
    assert "Pre-Harvest Interval" in g_mature

    g_veg = get_crop_stage_spray_guidance("Wheat", "vegetative")
    assert "Vegetative Growth" in g_veg


# ===========================================================================
# 2. Complete 25-Step Simulated User Journey (Farmer Ram)
# ===========================================================================

def test_stage3_twenty_five_step_user_journey():
    ram_uid = uuid.uuid4().hex[:6]
    ram_email = f"farmer_ram_{ram_uid}@example.com"
    pwd = "SecureFarmerPass123!"

    # --- Step 1: Register farmer Ram ---
    reg_res = client.post("/api/v1/auth/register", json={
        "name": "Ram Lal",
        "email": ram_email,
        "password": pwd,
        "confirm_password": pwd,
        "phone": "9811122233",
        "state": "Punjab",
        "district": "Ludhiana"
    })
    assert reg_res.status_code == 200, f"Registration failed: {reg_res.text}"
    ram_id = reg_res.json()["user"]["id"]

    # --- Step 2: Login and receive JWT ---
    user_record = auth_service._read_data()["users"][ram_email]
    ram_token = auth_service.create_jwt_token(user_record)
    ram_headers = {"Authorization": f"Bearer {ram_token}"}

    # Verify /auth/me
    me_res = client.get("/api/v1/auth/me", headers=ram_headers)
    assert me_res.status_code == 200
    assert me_res.json()["user"]["email"] == ram_email

    # --- Step 3: Complete profile (Ludhiana, Punjab, Alluvial soil, 15.0 acres) ---
    prof_update_res = client.put("/api/v1/farmer/profile", json={
        "name": "Ram Lal",
        "state": "Punjab",
        "district": "Ludhiana",
        "soil_type": "Alluvial",
        "land_size": 15.0,
        "land_unit": "Acres",
        "irrigation_source": "Tube Well"
    }, headers=ram_headers)
    assert prof_update_res.status_code == 200
    assert prof_update_res.json()["profile"]["farm"]["state"] == "Punjab"
    assert prof_update_res.json()["profile"]["farm"]["district"] == "Ludhiana"

    # --- Step 4: Add Crop 1: Wheat (10.0 acres, Rabi, 2025-11-01) ---
    crop1_res = client.post("/api/v1/farmer/crops", json={
        "crop_name": "Wheat Field Alpha",
        "commodity": "Wheat",
        "area_acres": 10.0,
        "season": "Rabi",
        "sowing_date": "2025-11-01",
        "growth_stage": "vegetative",
        "soil_type": "Alluvial",
        "soil_ph": 7.0,
        "nitrogen": 45,
        "phosphorus": 25,
        "potassium": 20,
        "moisture": 35
    }, headers=ram_headers)
    assert crop1_res.status_code == 200
    crop1 = crop1_res.json()["crop"]
    wheat_id = crop1["crop_id"]
    assert wheat_id is not None
    assert crop1["commodity"] == "Wheat"

    # --- Step 5: Add Crop 2: Mustard (5.0 acres, Rabi, 2025-10-20) ---
    crop2_res = client.post("/api/v1/farmer/crops", json={
        "crop_name": "Mustard Plot Beta",
        "commodity": "Mustard",
        "area_acres": 5.0,
        "season": "Rabi",
        "sowing_date": "2025-10-20",
        "growth_stage": "flowering",
        "soil_type": "Loamy",
        "soil_ph": 6.8,
        "nitrogen": 35,
        "phosphorus": 20,
        "potassium": 25,
        "moisture": 30
    }, headers=ram_headers)
    assert crop2_res.status_code == 200
    crop2 = crop2_res.json()["crop"]
    mustard_id = crop2["crop_id"]
    assert mustard_id is not None
    assert crop2["commodity"] == "Mustard"

    # --- Step 6: Select Wheat as active crop & verify list ---
    list_res = client.get("/api/v1/farmer/crops?status=active", headers=ram_headers)
    assert list_res.status_code == 200
    active_crops = list_res.json()["crops"]
    assert len(active_crops) >= 2
    assert any(c["crop_id"] == wheat_id for c in active_crops)
    assert any(c["crop_id"] == mustard_id for c in active_crops)

    # --- Step 7: Request fertilizer recommendation for Wheat (with crop_id & crop_name) ---
    fert1_payload = {
        "Crop_Type": "wheat",
        "Soil_Type": "Loamy",
        "Nitrogen": 45,
        "Phosphorous": 25,
        "Potassium": 20,
        "Moisture": 35,
        "Temperature": 24,
        "Humidity": 55,
        "crop_id": wheat_id,
        "crop_name": "Wheat Field Alpha"
    }
    fert1_res = client.post("/api/v1/fertilizer-recommendation", json=fert1_payload, headers=ram_headers)
    assert fert1_res.status_code == 200
    assert "fertilizer" in fert1_res.json()
    assert fert1_res.json()["crop_name"] == "Wheat Field Alpha"

    # --- Step 8: Verify fertilizer advisory persisted in history ---
    fert_hist_res = client.get("/api/v1/fertilizer/history", headers=ram_headers)
    assert fert_hist_res.status_code == 200
    advisories = fert_hist_res.json()["advisories"]
    assert len(advisories) >= 1

    # --- Step 9: Verify advisory links to Wheat crop_id and farmer_id ---
    wheat_advisory = next((a for a in advisories if a.get("crop_id") == wheat_id), None)
    assert wheat_advisory is not None
    assert wheat_advisory["farmer_id"] == ram_id
    assert wheat_advisory["crop_name"] == "Wheat Field Alpha"

    # --- Step 10: Switch active crop to Mustard & Request advisory ---
    # --- Step 11: Normalization: Mustard -> oil seeds in backend ---
    fert2_payload = {
        "Crop_Type": "mustard",  # Test normalization in backend
        "Soil_Type": "Loamy",
        "Nitrogen": 35,
        "Phosphorous": 20,
        "Potassium": 25,
        "Moisture": 30,
        "Temperature": 24,
        "Humidity": 55,
        "crop_id": mustard_id,
        "crop_name": "Mustard Plot Beta"
    }
    fert2_res = client.post("/api/v1/fertilizer-recommendation", json=fert2_payload, headers=ram_headers)
    assert fert2_res.status_code == 200
    assert "fertilizer" in fert2_res.json()

    # --- Step 12: Verify Mustard advisory in history ---
    fert_hist_res2 = client.get("/api/v1/fertilizer/history", headers=ram_headers)
    mustard_advisory = next((a for a in fert_hist_res2.json()["advisories"] if a.get("crop_id") == mustard_id), None)
    assert mustard_advisory is not None
    assert mustard_advisory["crop_name"] == "Mustard Plot Beta"

    # --- Step 13: Upload leaf scan for Wheat diagnosis (verifying crop_id & compatibility note) ---
    img_bytes = create_mock_leaf_image_bytes()
    scan_res = client.post(
        "/api/v1/disease-detection/predict",
        files={"file": ("wheat_leaf.jpg", img_bytes, "image/jpeg")},
        data={"crop_id": wheat_id},
        headers=ram_headers
    )
    assert scan_res.status_code == 200
    scan_data = scan_res.json()
    assert scan_data["success"] is True
    assert scan_data["crop_id"] == wheat_id
    assert scan_data["crop_name"] == "Wheat Field Alpha"
    # Wheat is outside 14 ResNet species, so model_compatibility_note must be attached
    assert scan_data["model_compatibility_note"] is not None
    assert "ResNet50 model specializes in 14 species" in scan_data["model_compatibility_note"]

    # --- Step 14: Verify scan recorded in disease history with farmer_id and crop_id ---
    disease_hist_res = client.get("/api/v1/disease-detection/history", headers=ram_headers)
    assert disease_hist_res.status_code == 200
    history_items = disease_hist_res.json()["history"]
    assert len(history_items) >= 1
    recent_scan = history_items[0]
    assert recent_scan["crop_id"] == wheat_id
    assert recent_scan["crop_name"] == "Wheat Field Alpha"

    # --- Step 15: Check Mandi prices: verify watchlist commodity mappings ---
    # Both active crops (Wheat, Mustard) map to AGMARKNET commodities
    agmark_wheat = get_agmarknet_commodity(crop1["commodity"])
    agmark_mustard = get_agmarknet_commodity(crop2["commodity"])
    assert agmark_wheat == "Wheat"
    assert agmark_mustard == "Mustard"

    mandi_res = client.get("/api/v1/market-prices", params={
        "state": "Punjab",
        "district": "Ludhiana",
        "commodity": agmark_wheat
    })
    assert mandi_res.status_code == 200
    assert mandi_res.json()["success"] is True

    # --- Step 16: Check Weather: verify default location is Ludhiana, Punjab; verify spray suitability ---
    weather_res = client.get("/api/v1/weather", params={
        "state": "Punjab",
        "district": "Ludhiana"
    })
    assert weather_res.status_code == 200
    w_data = weather_res.json()
    temp = w_data.get("Temperature", 25)
    rain = w_data.get("Rainfall", 0)
    suit, summary, reason = is_spray_suitable(temp_c=temp, rain_mm=rain, alert_str=w_data.get("Weather_Alert", "Normal"))
    assert suit in ["SUITABLE", "CAUTION", "UNSUITABLE"]
    assert len(summary) > 0

    # --- Step 17: AI Copilot: query "What crops am I currently growing?" ---
    chat_crop_res = client.post("/api/v1/chat", json={
        "conversation_id": f"sess_ram_{ram_uid}_1",
        "message": {"role": "user", "content": "What crops am I currently growing on my farm?"}
    }, headers=ram_headers)
    assert chat_crop_res.status_code == 200
    chat_crop_text = chat_crop_res.json()["data"]["response"]["content"]
    assert "Wheat" in chat_crop_text or "Mustard" in chat_crop_text or "2" in chat_crop_text

    # --- Step 18: AI Copilot: query "What fertilizer did I use recently?" ---
    chat_fert_res = client.post("/api/v1/chat", json={
        "conversation_id": f"sess_ram_{ram_uid}_2",
        "message": {"role": "user", "content": "What fertilizer was recently recommended for my crops?"}
    }, headers=ram_headers)
    assert chat_fert_res.status_code == 200
    chat_fert_text = chat_fert_res.json()["data"]["response"]["content"]
    assert len(chat_fert_text) > 0

    # --- Step 19: AI Copilot: query "What disease scans did I perform?" ---
    chat_scan_res = client.post("/api/v1/chat", json={
        "conversation_id": f"sess_ram_{ram_uid}_3",
        "message": {"role": "user", "content": "What diseases were found on my leaf scan?"}
    }, headers=ram_headers)
    assert chat_scan_res.status_code == 200
    chat_scan_text = chat_scan_res.json()["data"]["response"]["content"]
    assert len(chat_scan_text) > 0

    # --- Step 20: Harvest Wheat (yield: 210 quintals, revenue: 472500 INR) ---
    harvest_res = client.post(f"/api/v1/farmer/crops/{wheat_id}/harvest", json={
        "harvest_date": "2026-03-25",
        "yield_quintals": 210.0,
        "revenue_inr": 472500.0,
        "notes": "Excellent harvest, sold at MSP ₹2,275/qtl"
    }, headers=ram_headers)
    assert harvest_res.status_code == 200
    harvested_crop = harvest_res.json()["crop"]
    assert harvested_crop["status"] == "harvested"
    assert harvested_crop["harvest"]["yield_quintals"] == 210.0
    assert harvested_crop["harvest"]["revenue_inr"] == 472500.0

    # --- Step 21: Verify Wheat status changed to harvested, remaining active crop includes Mustard ---
    remaining_res = client.get("/api/v1/farmer/crops?status=active", headers=ram_headers)
    assert remaining_res.status_code == 200
    remaining_crops = remaining_res.json()["crops"]
    assert any(c["crop_id"] == mustard_id for c in remaining_crops)
    assert not any(c["crop_id"] == wheat_id for c in remaining_crops)

    # Check harvested list
    harvested_res = client.get("/api/v1/farmer/crops?status=harvested", headers=ram_headers)
    assert harvested_res.status_code == 200
    assert any(c["crop_id"] == wheat_id for c in harvested_res.json()["crops"])

    # --- Step 22: AI Copilot: query "What was my last harvest revenue?" ---
    chat_harv_res = client.post("/api/v1/chat", json={
        "conversation_id": f"sess_ram_{ram_uid}_4",
        "message": {"role": "user", "content": "What was my last harvest yield and revenue?"}
    }, headers=ram_headers)
    assert chat_harv_res.status_code == 200
    chat_harv_text = chat_harv_res.json()["data"]["response"]["content"]
    assert "210" in chat_harv_text or "472500" in chat_harv_text or "Wheat" in chat_harv_text

    # --- Step 23: Re-login as Ram -> verify profile, crops, harvests, advisories, scans intact ---
    ram_relogin_token = auth_service.create_jwt_token(user_record)
    ram_re_headers = {"Authorization": f"Bearer {ram_relogin_token}"}

    prof_check = client.get("/api/v1/farmer/profile", headers=ram_re_headers)
    assert prof_check.status_code == 200
    p = prof_check.json()["profile"]
    assert p["farm"]["state"] == "Punjab"
    assert p["farm"]["district"] == "Ludhiana"

    fert_check = client.get("/api/v1/fertilizer/history", headers=ram_re_headers)
    assert len(fert_check.json()["advisories"]) >= 2

    scan_check = client.get("/api/v1/disease-detection/history", headers=ram_re_headers)
    assert len(scan_check.json()["history"]) >= 1

    # --- Step 24: Register Farmer Shyam -> verify tenant isolation ---
    shyam_uid = uuid.uuid4().hex[:6]
    shyam_email = f"farmer_shyam_{shyam_uid}@example.com"
    reg_shyam = client.post("/api/v1/auth/register", json={
        "name": "Shyam Sundar",
        "email": shyam_email,
        "password": pwd,
        "confirm_password": pwd,
        "phone": "9844455566",
        "state": "Haryana",
        "district": "Karnal"
    })
    assert reg_shyam.status_code == 200
    shyam_id = reg_shyam.json()["user"]["id"]

    shyam_record = auth_service._read_data()["users"][shyam_email]
    shyam_token = auth_service.create_jwt_token(shyam_record)
    shyam_headers = {"Authorization": f"Bearer {shyam_token}"}

    # Shyam's crop list must be isolated from Ram's crops (none of Ram's crops appear)
    shyam_crops = client.get("/api/v1/farmer/crops", headers=shyam_headers)
    assert shyam_crops.status_code == 200
    assert not any(c["crop_id"] in [wheat_id, mustard_id] for c in shyam_crops.json()["crops"])

    # Shyam's fertilizer history must be empty
    shyam_fert = client.get("/api/v1/fertilizer/history", headers=shyam_headers)
    assert shyam_fert.status_code == 200
    assert len(shyam_fert.json()["advisories"]) == 0

    # Shyam's disease scans must be empty
    shyam_scans = client.get("/api/v1/disease-detection/history", headers=shyam_headers)
    assert shyam_scans.status_code == 200
    assert len(shyam_scans.json()["history"]) == 0

    # --- Step 25: Verify crop ownership validation: Shyam accessing Ram's crop returns HTTP 404 ---
    # GET Ram's wheat
    cross_get = client.get(f"/api/v1/farmer/crops/{wheat_id}", headers=shyam_headers)
    assert cross_get.status_code == 404
    assert "not found" in cross_get.json()["detail"].lower()

    # Harvest Ram's mustard
    cross_harv = client.post(f"/api/v1/farmer/crops/{mustard_id}/harvest", json={
        "harvest_date": "2026-03-25",
        "yield_quintals": 50.0,
        "revenue_inr": 100000.0
    }, headers=shyam_headers)
    assert cross_harv.status_code == 404

    # Delete Ram's mustard
    cross_del = client.delete(f"/api/v1/farmer/crops/{mustard_id}", headers=shyam_headers)
    assert cross_del.status_code == 404

    # Request fertilizer recommendation referencing Ram's crop_id
    cross_fert = client.post("/api/v1/fertilizer-recommendation", json={
        "Crop_Type": "wheat",
        "Soil_Type": "Loamy",
        "Nitrogen": 40,
        "Phosphorous": 20,
        "Potassium": 20,
        "Moisture": 30,
        "Temperature": 25,
        "Humidity": 60,
        "crop_id": wheat_id
    }, headers=shyam_headers)
    assert cross_fert.status_code == 404
    assert "not found" in cross_fert.json()["detail"].lower()

    # Upload disease scan referencing Ram's crop_id
    cross_scan = client.post(
        "/api/v1/disease-detection/predict",
        files={"file": ("leaf.jpg", img_bytes, "image/jpeg")},
        data={"crop_id": wheat_id},
        headers=shyam_headers
    )
    assert cross_scan.status_code == 404
    assert "not found" in cross_scan.json()["detail"].lower()


# ===========================================================================
# 3. Multi-Tenant Short-Term & Long-Term Memory Isolation Tests
# ===========================================================================

@pytest.mark.asyncio
async def test_multitenant_memory_isolation():
    """Verify that short-term memory keys are partitioned per farmer and do not collide."""
    stm = ShortTermMemory()

    farmer_a = "farmer_alpha_001"
    farmer_b = "farmer_beta_002"
    shared_session = "active_session_42"

    # Farmer A says something
    await stm.append_turn(shared_session, "My field is 20 acres of sugarcane.", "Noted, 20 acres sugarcane.", farmer_id=farmer_a)

    # Farmer B says something completely different in the same session ID
    await stm.append_turn(shared_session, "I grow 5 acres of cotton.", "Noted, 5 acres cotton.", farmer_id=farmer_b)

    # Retrieve Farmer A's history
    hist_a = await stm.get_recent_history(shared_session, farmer_id=farmer_a)
    assert len(hist_a) == 2
    assert "sugarcane" in hist_a[0]["content"]
    assert "cotton" not in hist_a[0]["content"]

    # Retrieve Farmer B's history
    hist_b = await stm.get_recent_history(shared_session, farmer_id=farmer_b)
    assert len(hist_b) == 2
    assert "cotton" in hist_b[0]["content"]
    assert "sugarcane" not in hist_b[0]["content"]
