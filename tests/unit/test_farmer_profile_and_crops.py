"""
Comprehensive Unit & Integration Test Suite for Farmer Profile & Multi-Crop Management.
Covers:
- Land unit conversion (Acres <-> Hectares)
- Profile retrieval and update (immutable email/farmer_id)
- Multi-crop CRUD with dual backward-compatible aliasing
- Crop filtering by status, season, commodity, and search
- Harvest gross revenue calculation and duplicate prevention
- Crop soft delete (archiving) and lifecycle history
- Cross-tenant crop ownership authorization enforcement
- Unauthenticated request rejection
- Disease detection token verification alignment
- Safe JSON-to-MongoDB migration idempotency
"""

import os
import uuid
import pytest
from fastapi.testclient import TestClient
from src.api.app import app
from src.services.auth_service import auth_service
from src.services.farmer_repository import farmer_repository, convert_to_acres
from src.services.migration_service import migration_service

client = TestClient(app)


# ---------------------------------------------------------------------------
# 1. Land Unit Conversion Unit Tests
# ---------------------------------------------------------------------------

def test_land_unit_conversion():
    # 1. Standard hectare conversion: 1 ha = 2.47105 acres
    assert convert_to_acres(1.0, "Hectares") == 2.47105
    assert convert_to_acres(10.0, "Hectares") == 24.7105
    assert convert_to_acres(2.5, "hectare") == 6.17762

    # 2. Standard acre preservation
    assert convert_to_acres(3.5, "Acres") == 3.5
    assert convert_to_acres(100.0, "acre") == 100.0

    # 3. Graceful handling of zero or None
    assert convert_to_acres(0.0, "Acres") == 0.0
    assert convert_to_acres(None, "Acres") == 0.0


# ---------------------------------------------------------------------------
# 2. Farmer Profile Retrieval & Update Tests
# ---------------------------------------------------------------------------

def test_farmer_profile_retrieval_and_update():
    unique_email = f"profile_test_{uuid.uuid4().hex[:6]}@example.com"
    pwd = "ValidFarmerPassword123!"
    reg_res = client.post("/api/v1/auth/register", json={
        "name": "Devendra Verma",
        "email": unique_email,
        "password": pwd,
        "confirm_password": pwd,
        "phone": "9876543210",
        "state": "Uttar Pradesh",
        "district": "Varanasi"
    })
    assert reg_res.status_code == 200
    token = reg_res.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. GET /api/v1/farmer/profile
    prof_res = client.get("/api/v1/farmer/profile", headers=headers)
    assert prof_res.status_code == 200
    prof = prof_res.json()["profile"]
    assert prof["email"] == unique_email
    assert prof["name"] == "Devendra Verma"
    assert prof["farm"]["district"] == "Varanasi"
    assert "crops_summary" in prof
    assert prof["crops_summary"]["total"] >= 1  # Started with starter crop

    # Verify sensitive hash/salt are never returned
    assert "password_hash" not in prof
    assert "password_salt" not in prof

    # 2. PUT /api/v1/farmer/profile
    update_payload = {
        "name": "Devendra Kumar Verma",
        "phone": "9998887776",
        "preferred_language": "hi",
        "farm_name": "Kashi Amrit Krishi Farm",
        "village": "Rohania",
        "total_land_area": 8.5,
        "land_unit": "Acres",
        "primary_soil_type": "Alluvial Loam",
        "irrigation_type": "Borewell + Drip Irrigation"
    }
    put_res = client.put("/api/v1/farmer/profile", json=update_payload, headers=headers)
    assert put_res.status_code == 200
    updated = put_res.json()["profile"]
    assert updated["name"] == "Devendra Kumar Verma"
    assert updated["phone"] == "9998887776"
    assert updated["preferred_language"] == "hi"
    assert updated["farm"]["farm_name"] == "Kashi Amrit Krishi Farm"
    assert updated["farm"]["village"] == "Rohania"
    assert updated["farm"]["total_land_area"] == 8.5
    assert updated["farm"]["primary_soil_type"] == "Alluvial Loam"
    assert updated["farm"]["irrigation_type"] == "Borewell + Drip Irrigation"

    # Verify email and farmer_id remained unchanged
    assert updated["email"] == unique_email
    assert updated["farmer_id"] == prof["farmer_id"]


# ---------------------------------------------------------------------------
# 3. Multi-Crop CRUD & Land Normalization Tests
# ---------------------------------------------------------------------------

def test_multi_crop_crud_and_hectare_normalization():
    unique_email = f"crop_norm_{uuid.uuid4().hex[:6]}@example.com"
    pwd = "ValidFarmerPassword123!"
    reg_res = client.post("/api/v1/auth/register", json={
        "name": "Gurmeet Singh",
        "email": unique_email,
        "password": pwd,
        "confirm_password": pwd,
        "state": "Punjab",
        "district": "Patiala"
    })
    assert reg_res.status_code == 200
    token = reg_res.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Add crop specified in Hectares (2.0 Hectares)
    new_crop_payload = {
        "name": "West Field Mustard",
        "commodity": "Mustard",
        "crop_type": "mustard",
        "variety": "Pusa Bold",
        "area": 2.0,
        "area_unit": "Hectares",
        "season": "Rabi",
        "sowing_date": "2026-10-25",
        "current_stage": "Vegetative",
        "soil_type": "Sandy Loam",
        "nitrogen": 35.0,
        "phosphorus": 18.0,
        "potassium": 20.0,
        "ph": 7.0,
        "moisture": 28.0
    }
    create_res = client.post("/api/v1/farmer/crops", json=new_crop_payload, headers=headers)
    assert create_res.status_code == 200
    crop = create_res.json()["crop"]

    # Verify backward compatibility dual aliases
    assert crop["id"] == crop["crop_id"]
    assert crop["name"] == crop["crop_name"]
    assert crop["stage"] == crop["current_stage"]
    assert crop["status"] == "active"
    crop_id = crop["crop_id"]

    # Verify hectare was converted to ~4.9421 acres
    assert crop["area"] == 2.0
    assert crop["area_unit"] == "Hectares"
    assert crop["area_acres"] == pytest.approx(4.9421, rel=1e-3)

    # 2. Update crop stage and soil telemetry
    update_res = client.put(f"/api/v1/farmer/crops/{crop_id}", json={
        "current_stage": "Flowering",
        "moisture": 32.0,
        "nitrogen": 38.0
    }, headers=headers)
    assert update_res.status_code == 200
    updated_crop = update_res.json()["crop"]
    assert updated_crop["current_stage"] == "Flowering"
    assert updated_crop["stage"] == "Flowering"
    assert updated_crop["moisture"] == 32.0


# ---------------------------------------------------------------------------
# 4. Crop Filtering by Status, Season, Commodity & Search Tests
# ---------------------------------------------------------------------------

def test_crop_filtering():
    unique_email = f"filter_test_{uuid.uuid4().hex[:6]}@example.com"
    pwd = "ValidFarmerPassword123!"
    reg_res = client.post("/api/v1/auth/register", json={
        "name": "Kavita Bai",
        "email": unique_email,
        "password": pwd,
        "confirm_password": pwd,
        "state": "Madhya Pradesh",
        "district": "Indore"
    })
    token = reg_res.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Add 2 specific crops
    client.post("/api/v1/farmer/crops", json={
        "crop_name": "Gram Plot 1",
        "commodity": "Gram",
        "variety": "JG-11",
        "area_acres": 3.0,
        "season": "Rabi"
    }, headers=headers)

    client.post("/api/v1/farmer/crops", json={
        "crop_name": "Soybean Plot 2",
        "commodity": "Soybean",
        "variety": "JS-335",
        "area_acres": 5.0,
        "season": "Kharif"
    }, headers=headers)

    # 1. Filter by commodity
    res_gram = client.get("/api/v1/farmer/crops?commodity=Gram", headers=headers)
    assert res_gram.status_code == 200
    crops_gram = res_gram.json()["crops"]
    assert all(c["commodity"].lower() == "gram" for c in crops_gram)
    assert len(crops_gram) >= 1

    # 2. Filter by season
    res_kharif = client.get("/api/v1/farmer/crops?season=Kharif", headers=headers)
    assert res_kharif.status_code == 200
    crops_kharif = res_kharif.json()["crops"]
    assert all(c["season"].lower() == "kharif" for c in crops_kharif)

    # 3. Search query
    res_search = client.get("/api/v1/farmer/crops?search=JS-335", headers=headers)
    assert res_search.status_code == 200
    crops_search = res_search.json()["crops"]
    assert len(crops_search) == 1
    assert crops_search[0]["variety"] == "JS-335"


# ---------------------------------------------------------------------------
# 5. Crop Harvesting Gross Revenue & Duplicate Prevention Tests
# ---------------------------------------------------------------------------

def test_crop_harvest_gross_revenue():
    unique_email = f"harvest_test_{uuid.uuid4().hex[:6]}@example.com"
    pwd = "ValidFarmerPassword123!"
    reg_res = client.post("/api/v1/auth/register", json={
        "name": "Manjeet Singh",
        "email": unique_email,
        "password": pwd,
        "confirm_password": pwd,
        "state": "Haryana",
        "district": "Karnal"
    })
    token = reg_res.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Add a crop
    add_res = client.post("/api/v1/farmer/crops", json={
        "crop_name": "Premium Basmati 1121",
        "commodity": "Rice",
        "area_acres": 4.0,
        "season": "Kharif"
    }, headers=headers)
    crop_id = add_res.json()["crop"]["crop_id"]

    # 1. Harvest crop: 30 quintals @ ₹3,500/quintal = ₹105,000 gross revenue
    harvest_res = client.post(f"/api/v1/farmer/crops/{crop_id}/harvest", json={
        "actual_harvest_date": "2026-11-20",
        "yield_quintals": 30.0,
        "selling_price_per_quintal": 3500.0
    }, headers=headers)
    assert harvest_res.status_code == 200
    harvested = harvest_res.json()["crop"]

    assert harvested["status"] == "harvested"
    assert harvested["current_stage"] == "Harvested"
    assert harvested["actual_harvest_date"] == "2026-11-20"
    h_details = harvested["harvest"]
    assert h_details["yield_quintals"] == 30.0
    assert h_details["selling_price_per_quintal"] == 3500.0
    assert h_details["total_revenue"] == 105000.0
    assert h_details["revenue_type"] == "gross_revenue"
    assert h_details["currency"] == "INR"

    # 2. Duplicate harvesting must be strictly rejected
    dup_harvest = client.post(f"/api/v1/farmer/crops/{crop_id}/harvest", json={
        "actual_harvest_date": "2026-11-21",
        "yield_quintals": 10.0,
        "selling_price_per_quintal": 3000.0
    }, headers=headers)
    assert dup_harvest.status_code == 400
    assert "already been harvested" in dup_harvest.json()["detail"].lower()

    # 3. Negative yield or negative price must be rejected
    neg_res = client.post("/api/v1/farmer/crops/nonexistent/harvest", json={
        "actual_harvest_date": "2026-11-21",
        "yield_quintals": -5.0,
        "selling_price_per_quintal": 2000.0
    }, headers=headers)
    assert neg_res.status_code == 422 or neg_res.status_code == 400


# ---------------------------------------------------------------------------
# 6. Crop Soft Delete (Archival) & Lifecycle History Tests
# ---------------------------------------------------------------------------

def test_crop_soft_delete_and_lifecycle_history():
    unique_email = f"archive_test_{uuid.uuid4().hex[:6]}@example.com"
    pwd = "ValidFarmerPassword123!"
    reg_res = client.post("/api/v1/auth/register", json={
        "name": "Anil Sharma",
        "email": unique_email,
        "password": pwd,
        "confirm_password": pwd,
        "state": "Rajasthan",
        "district": "Jaipur"
    })
    token = reg_res.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Add crop
    add_res = client.post("/api/v1/farmer/crops", json={
        "crop_name": "Bajra Plot A",
        "commodity": "Pearl Millet (Bajra)",
        "area_acres": 3.0,
        "season": "Kharif"
    }, headers=headers)
    crop_id = add_res.json()["crop"]["crop_id"]

    # Check history before delete
    hist_res = client.get(f"/api/v1/farmer/crops/{crop_id}/history", headers=headers)
    assert hist_res.status_code == 200
    assert hist_res.json()["success"] is True
    assert len(hist_res.json()["timeline"]) >= 1

    # Soft delete
    del_res = client.delete(f"/api/v1/farmer/crops/{crop_id}", headers=headers)
    assert del_res.status_code == 200
    assert del_res.json()["success"] is True

    # Active listing should NOT include it anymore
    active_crops = client.get("/api/v1/farmer/crops", headers=headers).json()["crops"]
    assert all(c["crop_id"] != crop_id for c in active_crops)


# ---------------------------------------------------------------------------
# 7. Cross-Tenant Ownership Protection Tests
# ---------------------------------------------------------------------------

def test_cross_tenant_crop_ownership_protection():
    # Farmer A
    email_a = f"farmer_a_{uuid.uuid4().hex[:6]}@example.com"
    pwd = "Password123!"
    res_a = client.post("/api/v1/auth/register", json={
        "name": "Farmer A",
        "email": email_a,
        "password": pwd,
        "confirm_password": pwd
    })
    token_a = res_a.json()["token"]

    # Farmer B
    email_b = f"farmer_b_{uuid.uuid4().hex[:6]}@example.com"
    res_b = client.post("/api/v1/auth/register", json={
        "name": "Farmer B",
        "email": email_b,
        "password": pwd,
        "confirm_password": pwd
    })
    token_b = res_b.json()["token"]

    # Farmer A creates a crop
    add_res = client.post("/api/v1/farmer/crops", json={
        "crop_name": "Secret Crop of A",
        "commodity": "Wheat",
        "area_acres": 2.0
    }, headers={"Authorization": f"Bearer {token_a}"})
    crop_id_a = add_res.json()["crop"]["crop_id"]

    # Farmer B attempts to update Farmer A's crop -> Rejected
    hijack_res = client.put(f"/api/v1/farmer/crops/{crop_id_a}", json={
        "current_stage": "Hijacked"
    }, headers={"Authorization": f"Bearer {token_b}"})
    assert hijack_res.status_code in (403, 404)

    # Farmer B attempts to harvest Farmer A's crop -> Rejected
    steal_harvest = client.post(f"/api/v1/farmer/crops/{crop_id_a}/harvest", json={
        "actual_harvest_date": "2026-11-20",
        "yield_quintals": 10.0,
        "selling_price_per_quintal": 2000.0
    }, headers={"Authorization": f"Bearer {token_b}"})
    assert steal_harvest.status_code in (403, 404)

    # Farmer B attempts to delete Farmer A's crop -> Rejected
    delete_hijack = client.delete(f"/api/v1/farmer/crops/{crop_id_a}", headers={"Authorization": f"Bearer {token_b}"})
    assert delete_hijack.status_code in (403, 404)


# ---------------------------------------------------------------------------
# 8. Unauthenticated Access Rejection Tests
# ---------------------------------------------------------------------------

def test_unauthenticated_requests_rejected():
    assert client.get("/api/v1/farmer/profile").status_code == 401
    assert client.put("/api/v1/farmer/profile", json={"name": "Hacker"}).status_code == 401
    assert client.get("/api/v1/farmer/crops").status_code == 401
    assert client.post("/api/v1/farmer/crops", json={"commodity": "Wheat"}).status_code == 401
    assert client.put("/api/v1/farmer/crops/any_id", json={"stage": "Test"}).status_code == 401
    assert client.delete("/api/v1/farmer/crops/any_id").status_code == 401


# ---------------------------------------------------------------------------
# 9. Disease Detection Token Alignment Test
# ---------------------------------------------------------------------------

def test_disease_detection_token_alignment():
    # Verify that get_current_user_optional in disease_detection.py works cleanly with valid token
    unique_email = f"disease_auth_{uuid.uuid4().hex[:6]}@example.com"
    pwd = "ValidFarmerPassword123!"
    reg_res = client.post("/api/v1/auth/register", json={
        "name": "Pooja Devi",
        "email": unique_email,
        "password": pwd,
        "confirm_password": pwd
    })
    token = reg_res.json()["token"]

    from src.api.v1.disease_detection import get_current_user_optional
    extracted_id = get_current_user_optional(f"Bearer {token}")
    assert extracted_id is not None
    assert extracted_id.startswith("farmer_")


# ---------------------------------------------------------------------------
# 10. Safe Migration Idempotency Test
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_migration_service_idempotent():
    # 1. Run migration
    summary1 = await migration_service.run_migration()
    assert summary1["status"] in ("success", "fallback_active")
    assert "backup_file" in summary1
    assert os.path.exists(summary1["backup_file"])

    # 2. Run migration a second time -> idempotent
    summary2 = await migration_service.run_migration()
    assert summary2["status"] in ("success", "fallback_active")
    # New records migrated should be 0 because all existed
    if summary2.get("mongodb_connected"):
        assert summary2["farmers_migrated_now"] == 0
        assert summary2["crops_migrated_now"] == 0
