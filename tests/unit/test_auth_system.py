"""
Unit and integration tests for the complete Authentication & Session Management System.
"""

import uuid
import pytest
from fastapi.testclient import TestClient
from src.api.app import app
from src.services.auth_service import auth_service

client = TestClient(app)


def test_complete_registration_and_validation():
    # 1. Reject mismatched confirm_password
    res = client.post("/api/v1/auth/register", json={
        "name": "Arjun Patel",
        "email": f"arjun_{uuid.uuid4().hex[:6]}@example.com",
        "password": "Password123!",
        "confirm_password": "MismatchedPassword123!",
        "state": "Gujarat",
        "district": "Ahmedabad"
    })
    assert res.status_code == 400
    assert "Passwords do not match" in res.json()["detail"]

    # 2. Reject short password
    res = client.post("/api/v1/auth/register", json={
        "name": "Arjun Patel",
        "email": f"arjun_{uuid.uuid4().hex[:6]}@example.com",
        "password": "123",
        "confirm_password": "123"
    })
    assert res.status_code == 400
    assert "at least 6 characters" in res.json()["detail"]

    # 3. Reject invalid email format
    res = client.post("/api/v1/auth/register", json={
        "name": "Arjun Patel",
        "email": "invalid-email-format",
        "password": "ValidPassword123",
        "confirm_password": "ValidPassword123"
    })
    assert res.status_code == 400
    assert "valid email" in res.json()["detail"].lower()

    # 4. Successful registration
    test_email = f"farmer_{uuid.uuid4().hex[:8]}@example.com"
    test_password = "SecurePassword2026!"
    reg_res = client.post("/api/v1/auth/register", json={
        "name": "Vikram Singh",
        "email": test_email,
        "password": test_password,
        "confirm_password": test_password,
        "phone": "9876543210",
        "state": "Haryana",
        "district": "Karnal"
    })
    assert reg_res.status_code == 200
    reg_data = reg_res.json()
    assert reg_data["success"] is True
    assert "token" in reg_data
    assert reg_data["user"]["email"] == test_email
    assert reg_data["user"]["name"] == "Vikram Singh"
    # Ensure sensitive credentials are never leaked
    assert "password" not in reg_data["user"]
    assert "password_hash" not in reg_data["user"]
    assert "password_salt" not in reg_data["user"]

    # 5. Reject duplicate registration with same email
    dup_res = client.post("/api/v1/auth/register", json={
        "name": "Duplicate Farmer",
        "email": test_email.upper(),  # Test case-insensitivity
        "password": "AnotherPassword123",
        "confirm_password": "AnotherPassword123"
    })
    assert dup_res.status_code == 400
    assert "already exists" in dup_res.json()["detail"].lower()


def test_direct_password_login_flow():
    # Register a known user
    test_email = f"login_test_{uuid.uuid4().hex[:8]}@example.com"
    test_password = "FarmerSecretPassword789!"
    reg_res = client.post("/api/v1/auth/register", json={
        "name": "Harpreet Kaur",
        "email": test_email,
        "password": test_password,
        "confirm_password": test_password,
        "state": "Punjab",
        "district": "Amritsar"
    })
    assert reg_res.status_code == 200

    # 1. Login with empty credentials
    empty_res = client.post("/api/v1/auth/login", json={"email": "", "password": ""})
    assert empty_res.status_code == 400

    # 2. Login with incorrect password
    wrong_pwd_res = client.post("/api/v1/auth/login", json={
        "email": test_email,
        "password": "WrongPassword999!"
    })
    assert wrong_pwd_res.status_code == 401
    assert "Invalid email or password" in wrong_pwd_res.json()["detail"]

    # 3. Login with non-existent user email
    non_existent_res = client.post("/api/v1/auth/login", json={
        "email": "nobody_exists_here_999@example.com",
        "password": "SomePassword123"
    })
    assert non_existent_res.status_code == 401
    assert "Invalid email or password" in non_existent_res.json()["detail"]

    # 4. Successful login with correct credentials
    login_res = client.post("/api/v1/auth/login", json={
        "email": test_email,
        "password": test_password
    })
    assert login_res.status_code == 200
    login_data = login_res.json()
    assert login_data["success"] is True
    assert "token" in login_data
    token = login_data["token"]
    assert isinstance(token, str) and len(token) > 20
    assert login_data["user"]["email"] == test_email
    assert login_data["user"]["name"] == "Harpreet Kaur"
    # Verify no secrets in response
    assert "password_hash" not in login_data["user"]
    assert "password_salt" not in login_data["user"]

    # 5. Access protected route /api/v1/auth/me with Bearer token
    headers = {"Authorization": f"Bearer {token}"}
    me_res = client.get("/api/v1/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["user"]["email"] == test_email

    # 6. Access protected route with invalid token
    bad_token_res = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert bad_token_res.status_code == 401

    # 7. Access protected route without Authorization header
    no_auth_res = client.get("/api/v1/auth/me")
    assert no_auth_res.status_code == 401

    # 8. Test Logout endpoint
    logout_res = client.post("/api/v1/auth/logout", headers=headers)
    assert logout_res.status_code == 200
    assert logout_res.json()["success"] is True

    # 9. Test Logout without token
    logout_unauth_res = client.post("/api/v1/auth/logout")
    assert logout_unauth_res.status_code == 401


def test_password_hashing_and_database_security():
    # Verify passwords are never stored in plain text
    test_email = f"secure_vault_{uuid.uuid4().hex[:6]}@example.com"
    plain_password = "SuperSecretPassword123!"
    auth_service.register_user(
        email=test_email,
        password=plain_password,
        name="Vault Test"
    )

    data = auth_service._read_data()
    stored_user = data["users"].get(test_email)
    assert stored_user is not None
    # Must NOT contain plain text password anywhere
    assert "password" not in stored_user
    assert stored_user["password_hash"] != plain_password
    assert len(stored_user["password_hash"]) == 64  # hex string of 32-byte sha256
    assert len(stored_user["password_salt"]) == 32  # hex string of 16-byte random salt


def test_forgot_password_endpoint():
    # 1. Invalid email format
    bad_email_res = client.post("/api/v1/auth/forgot-password", json={"email": "not-an-email"})
    assert bad_email_res.status_code == 400

    # 2. Valid email request
    good_email_res = client.post("/api/v1/auth/forgot-password", json={"email": "farmer@example.com"})
    assert good_email_res.status_code == 200
    assert "message" in good_email_res.json()
