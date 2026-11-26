import pytest
from unittest.mock import patch
from fastapi.testclient import TestClient
from src.api.app import app
from src.services.auth_service import auth_service

client = TestClient(app)


def test_registration_validation():
    # 1. Invalid short password
    short_res = client.post("/api/v1/auth/register", json={
        "email": "farmer1@example.com",
        "password": "123",
        "name": "Ramesh"
    })
    assert short_res.status_code == 400
    assert "at least 6 characters" in short_res.json()["detail"]

    # 2. Invalid email format
    invalid_email_res = client.post("/api/v1/auth/register", json={
        "email": "notanemail",
        "password": "validpassword123",
        "name": "Ramesh"
    })
    assert invalid_email_res.status_code == 400

    # 3. Successful registration with fresh email
    import uuid
    unique_email = f"farmer_{uuid.uuid4().hex[:6]}@example.com"
    good_res = client.post("/api/v1/auth/register", json={
        "email": unique_email,
        "password": "validpassword123",
        "name": "Ramesh Kumar",
        "state": "Punjab",
        "district": "Ludhiana"
    })
    assert good_res.status_code == 200
    assert good_res.json()["success"] is True
    assert good_res.json()["user"]["email"] == unique_email


def test_strict_otp_workflow():
    # Ensure test user exists
    try:
        auth_service.register_user(
            email="farmer.otp@example.com",
            password="securepassword123",
            name="Suresh Singh"
        )
    except ValueError:
        pass

    # 1. Without SMTP configured, request-otp fails with clear error
    with patch("src.services.email_service.email_service.is_smtp_configured", return_value=False):
        fail_smtp_res = client.post("/api/v1/auth/login-request", json={
            "email": "farmer.otp@example.com",
            "password": "securepassword123"
        })
        assert fail_smtp_res.status_code == 400
        assert "SMTP" in fail_smtp_res.json()["detail"]

    # 2. With SMTP configured and email delivered
    with patch("src.services.email_service.email_service.is_smtp_configured", return_value=True), \
         patch("src.services.email_service.email_service.send_otp_email", return_value=(True, "Sent")):
        req_res = client.post("/api/v1/auth/login-request", json={
            "email": "farmer.otp@example.com",
            "password": "securepassword123"
        })
        assert req_res.status_code == 200
        assert req_res.json()["success"] is True
        # Verify that OTP is strictly NEVER in the response
        assert "dev_otp" not in req_res.json()
        assert "otp" not in req_res.json()

        # Retrieve generated OTP from internal service state for testing verification
        internal_otp = auth_service._otps["farmer.otp@example.com"]["otp"]

        # 3. Wrong OTP is strictly rejected
        wrong_res = client.post("/api/v1/auth/verify-otp", json={
            "email": "farmer.otp@example.com",
            "otp": "999999"
        })
        assert wrong_res.status_code == 400
        assert "Incorrect OTP" in wrong_res.json()["detail"]

        # 4. Correct OTP logs in successfully and returns JWT token
        correct_res = client.post("/api/v1/auth/verify-otp", json={
            "email": "farmer.otp@example.com",
            "otp": internal_otp
        })
        assert correct_res.status_code == 200
        assert "token" in correct_res.json()
        assert correct_res.json()["user"]["email"] == "farmer.otp@example.com"


def test_crop_crud_operations():
    # Register and create token
    try:
        auth_service.register_user(
            email="crop.farmer@example.com",
            password="password123",
            name="Balwinder"
        )
    except ValueError:
        pass

    user = auth_service._read_data()["users"]["crop.farmer@example.com"]
    token = auth_service.create_jwt_token(user)
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Get initial crops
    get_res = client.get("/api/v1/farmer/crops", headers=headers)
    assert get_res.status_code == 200
    initial_count = len(get_res.json()["crops"])

    # 2. Add new crop
    new_crop_payload = {
        "name": "Basmati Paddy Field",
        "commodity": "Rice",
        "crop_type": "rice",
        "area_acres": 4.0,
        "sowing_date": "2026-11-01",
        "stage": "Seedling",
        "soil_type": "Clayey",
        "nitrogen": 45.0,
        "phosphorus": 25.0,
        "potassium": 25.0,
        "ph": 6.8,
        "moisture": 45.0
    }
    add_res = client.post("/api/v1/farmer/crops", json=new_crop_payload, headers=headers)
    assert add_res.status_code == 200
    created = add_res.json()["crop"]
    assert created["name"] == "Basmati Paddy Field"
    crop_id = created["id"]

    # 3. Update crop
    update_res = client.put(f"/api/v1/farmer/crops/{crop_id}", json={"stage": "Flowering", "area_acres": 4.5}, headers=headers)
    assert update_res.status_code == 200
    assert update_res.json()["crop"]["stage"] == "Flowering"
    assert update_res.json()["crop"]["area_acres"] == 4.5

    # 4. Delete crop
    del_res = client.delete(f"/api/v1/farmer/crops/{crop_id}", headers=headers)
    assert del_res.status_code == 200

    # 5. Check count restored
    after_res = client.get("/api/v1/farmer/crops", headers=headers)
    assert len(after_res.json()["crops"]) == initial_count
