"""
Authentication & Farmer Account Service.
Strict authentication: PBKDF2 password hashing, real email OTP dispatch, and official Google token verification.
"""

import os
import json
import time
import uuid
import secrets
import hashlib
from typing import Dict, Any, List, Optional, Tuple
import jwt
import httpx

from src.core.config import settings
from src.core.logging import get_logger
from src.services.email_service import email_service

logger = get_logger("auth_service")

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data")
DB_FILE = os.path.join(DATA_DIR, "farmer_store.json")


def _hash_password(password: str, salt: Optional[str] = None) -> Tuple[str, str]:
    if not salt:
        salt = secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac(
        'sha256',
        password.encode('utf-8'),
        salt.encode('utf-8'),
        100000
    )
    return key.hex(), salt


def _verify_password(password: str, salt: str, expected_hash: str) -> bool:
    key, _ = _hash_password(password, salt)
    return secrets.compare_digest(key, expected_hash)


class AuthService:
    def __init__(self):
        self._ensure_storage()
        self._otps: Dict[str, Dict[str, Any]] = {}  # email -> {otp, expires_at, name}

    def _ensure_storage(self):
        os.makedirs(DATA_DIR, exist_ok=True)
        if not os.path.exists(DB_FILE):
            default_data = {"users": {}}
            with open(DB_FILE, "w", encoding="utf-8") as f:
                json.dump(default_data, f, indent=2)

    def _read_data(self) -> Dict[str, Any]:
        self._ensure_storage()
        try:
            with open(DB_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception as e:
            logger.error(f"Error reading DB: {e}")
            return {"users": {}}

    def _write_data(self, data: Dict[str, Any]):
        try:
            temp_file = f"{DB_FILE}.tmp.{uuid.uuid4().hex}"
            with open(temp_file, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
            os.replace(temp_file, DB_FILE)
        except Exception as e:
            logger.error(f"Error writing DB: {e}")

    def authenticate_user(
        self,
        email: str,
        password: str
    ) -> Tuple[bool, str, Optional[str], Optional[Dict[str, Any]]]:
        """
        Direct password authentication.
        Returns: (success: bool, message: str, token: Optional[str], user: Optional[Dict[str, Any]])
        """
        email_clean = email.strip().lower()
        if not email_clean or not password:
            return False, "Email and password are required.", None, None

        data = self._read_data()
        user = data["users"].get(email_clean)
        if not user:
            return False, "Invalid email or password.", None, None

        if not user.get("password_salt") or not user.get("password_hash"):
            return False, "This account uses social sign-in (e.g. Google).", None, None

        if not _verify_password(password, user["password_salt"], user["password_hash"]):
            return False, "Invalid email or password.", None, None

        token = self.create_jwt_token(user)
        return True, "Login successful.", token, self._sanitize_user(user)

    def request_password_reset(self, email: str) -> Tuple[bool, str]:
        """
        Processes a password reset request.
        """
        email_clean = email.strip().lower()
        data = self._read_data()
        user = data["users"].get(email_clean)
        if not user:
            return True, "If an account exists with this email, instructions have been sent."

        if email_service.is_smtp_configured():
            otp = str(secrets.randbelow(900000) + 100000)
            expires_at = time.time() + 600
            sent, msg = email_service.send_otp_email(email_clean, otp, user.get("name", "Farmer"))
            if sent:
                self._otps[email_clean] = {
                    "otp": otp,
                    "expires_at": expires_at,
                    "name": user.get("name", "Farmer"),
                    "is_reset": True
                }
                return True, f"A password reset code has been sent to {email_clean}."
            return False, f"Email delivery failed: {msg}"
        else:
            return True, (
                "Password reset request received. SMTP email delivery is not configured in .env. "
                "Please configure SMTP_USER & SMTP_PASSWORD or contact the administrator."
            )

    def register_user(
        self,
        email: str,
        password: str,
        name: str,
        phone: Optional[str] = "",
        state: Optional[str] = "Punjab",
        district: Optional[str] = "Ludhiana"
    ) -> Dict[str, Any]:
        email_clean = email.strip().lower()
        if not email_clean or "@" not in email_clean or "." not in email_clean:
            raise ValueError("Please provide a valid email address.")
        if len(password) < 6:
            raise ValueError("Password must be at least 6 characters long.")
        if not name or not name.strip():
            raise ValueError("Farmer name is required.")

        data = self._read_data()
        if email_clean in data["users"]:
            raise ValueError("An account with this email already exists. Please sign in.")

        pwd_hash, pwd_salt = _hash_password(password)
        farmer_id = f"farmer_{uuid.uuid4().hex[:8]}"
        
        # Initial default plot for farmer
        starter_crops = [
            {
                "id": f"crop_{uuid.uuid4().hex[:6]}",
                "name": "Main Plot Wheat",
                "commodity": "Wheat",
                "crop_type": "wheat",
                "area_acres": 2.0,
                "sowing_date": "2026-10-20",
                "stage": "Vegetative",
                "soil_type": "Loamy",
                "nitrogen": 40.0,
                "phosphorus": 20.0,
                "potassium": 20.0,
                "ph": 6.5,
                "moisture": 30.0
            }
        ]

        user_record = {
            "id": farmer_id,
            "farmer_id": farmer_id,
            "email": email_clean,
            "name": name.strip(),
            "phone": phone or "",
            "preferred_language": "hi",
            "state": state or "Punjab",
            "district": district or "Ludhiana",
            "farm": {
                "farm_name": f"{name.strip()}'s Farm",
                "state": state or "Punjab",
                "district": district or "Ludhiana",
                "village": None,
                "total_land_area": 2.0,
                "land_unit": "Acres",
                "primary_soil_type": "Loamy",
                "irrigation_type": "Tube Well",
            },
            "password_hash": pwd_hash,
            "password_salt": pwd_salt,
            "created_at": time.time(),
            "crops": starter_crops
        }

        data["users"][email_clean] = user_record
        self._write_data(data)
        return self._sanitize_user(user_record)

    def request_login_otp(self, email: str, password: str) -> Tuple[bool, str]:
        """
        Validates credentials and strictly sends real 6-digit OTP to user's email.
        Returns: (success: bool, message: str)
        """
        email_clean = email.strip().lower()
        data = self._read_data()
        user = data["users"].get(email_clean)
        
        if not user:
            return False, "Invalid email or password."

        if not _verify_password(password, user["password_salt"], user["password_hash"]):
            return False, "Invalid email or password."

        # Check SMTP server configuration
        if not email_service.is_smtp_configured():
            return False, (
                "SMTP email server is not configured in .env. "
                "Please configure SMTP_USER and SMTP_PASSWORD in farmanything/.env (e.g. Gmail & Google App Password) "
                "so the system can deliver real OTP emails to your inbox."
            )

        # Generate 6-digit OTP
        otp = str(secrets.randbelow(900000) + 100000)
        expires_at = time.time() + 600  # 10 minutes

        # Dispatch real email
        sent, msg = email_service.send_otp_email(email_clean, otp, user.get("name", "Farmer"))
        if not sent:
            return False, msg

        self._otps[email_clean] = {
            "otp": otp,
            "expires_at": expires_at,
            "name": user.get("name", "Farmer")
        }

        return True, f"A 6-digit verification code has been sent to {email_clean}. Please check your inbox."

    def verify_login_otp(self, email: str, otp_code: str) -> Tuple[bool, str, Optional[str], Optional[Dict[str, Any]]]:
        """
        Verifies 6-digit OTP entered by the user.
        """
        email_clean = email.strip().lower()
        cached = self._otps.get(email_clean)
        
        if not cached:
            return False, "No active login request found for this email. Please sign in again.", None, None

        if time.time() > cached["expires_at"]:
            self._otps.pop(email_clean, None)
            return False, "The OTP has expired. Please request a new code.", None, None

        if not secrets.compare_digest(str(cached["otp"]).strip(), str(otp_code).strip()):
            return False, "Incorrect OTP code. Please check your email inbox and try again.", None, None

        # Success - clean up OTP
        self._otps.pop(email_clean, None)

        data = self._read_data()
        user = data["users"].get(email_clean)
        if not user:
            return False, "User account not found.", None, None

        token = self.create_jwt_token(user)
        return True, "Login successful.", token, self._sanitize_user(user)

    def resend_otp(self, email: str) -> Tuple[bool, str]:
        email_clean = email.strip().lower()
        data = self._read_data()
        user = data["users"].get(email_clean)
        if not user:
            return False, "User account not found."

        if not email_service.is_smtp_configured():
            return False, "SMTP email server is not configured in .env. Please configure SMTP_USER and SMTP_PASSWORD."

        otp = str(secrets.randbelow(900000) + 100000)
        expires_at = time.time() + 600

        sent, msg = email_service.send_otp_email(email_clean, otp, user.get("name", "Farmer"))
        if not sent:
            return False, msg

        self._otps[email_clean] = {
            "otp": otp,
            "expires_at": expires_at,
            "name": user.get("name", "Farmer")
        }

        return True, f"A fresh verification code has been sent to {email_clean}."

    async def verify_google_credential(self, credential: str) -> Tuple[str, Dict[str, Any]]:
        """
        Verifies real Google ID token with Google's public tokeninfo endpoint.
        """
        if not credential or not credential.strip():
            raise ValueError("Missing Google credential.")

        async with httpx.AsyncClient(timeout=10) as client:
            res = await client.get(f"https://oauth2.googleapis.com/tokeninfo?id_token={credential}")
            if res.status_code != 200:
                raise ValueError("Invalid Google credential token or token expired.")
            info = res.json()
            email = info.get("email")
            name = info.get("name") or "Google Verified Farmer"
            google_id = info.get("sub")
            email_verified = info.get("email_verified") in (True, "true")

            if not email or not email_verified:
                raise ValueError("Google account email is not verified.")

        email_clean = email.strip().lower()
        data = self._read_data()
        user = data["users"].get(email_clean)

        if not user:
            farmer_id = f"farmer_g_{uuid.uuid4().hex[:8]}"
            user = {
                "id": farmer_id,
                "email": email_clean,
                "name": name,
                "phone": "",
                "state": "Punjab",
                "district": "Ludhiana",
                "google_id": google_id,
                "password_hash": "",
                "password_salt": "",
                "created_at": time.time(),
                "crops": [
                    {
                        "id": f"crop_{uuid.uuid4().hex[:6]}",
                        "name": "Main Wheat Field",
                        "commodity": "Wheat",
                        "crop_type": "wheat",
                        "area_acres": 2.5,
                        "sowing_date": "2026-10-15",
                        "stage": "Tillering",
                        "soil_type": "Loamy",
                        "nitrogen": 45.0,
                        "phosphorus": 22.0,
                        "potassium": 25.0,
                        "ph": 6.8,
                        "moisture": 35.0
                    }
                ]
            }
            data["users"][email_clean] = user
            self._write_data(data)

        token = self.create_jwt_token(user)
        return token, self._sanitize_user(user)

    def create_jwt_token(self, user: Dict[str, Any]) -> str:
        payload = {
            "sub": user["id"],
            "email": user["email"],
            "name": user["name"],
            "exp": time.time() + 86400 * 7  # 7 days
        }
        return jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")

    def verify_jwt_token(self, token: str) -> Optional[Dict[str, Any]]:
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
            email = payload.get("email")
            data = self._read_data()
            user = data["users"].get(email)
            if user:
                return self._sanitize_user(user)
            return None
        except Exception:
            return None

    def get_user_crops(self, user_id: str) -> List[Dict[str, Any]]:
        data = self._read_data()
        for user in data["users"].values():
            if user["id"] == user_id:
                return user.get("crops", [])
        return []

    def add_user_crop(self, user_id: str, crop_data: Dict[str, Any]) -> Dict[str, Any]:
        data = self._read_data()
        for email, user in data["users"].items():
            if user["id"] == user_id:
                crop = {
                    "id": f"crop_{uuid.uuid4().hex[:6]}",
                    "name": crop_data.get("name", "New Crop"),
                    "commodity": crop_data.get("commodity", "Wheat"),
                    "crop_type": crop_data.get("crop_type", crop_data.get("commodity", "wheat").lower()),
                    "area_acres": float(crop_data.get("area_acres", 1.0)),
                    "sowing_date": crop_data.get("sowing_date", "2026-10-01"),
                    "stage": crop_data.get("stage", "Vegetative"),
                    "soil_type": crop_data.get("soil_type", "Loamy"),
                    "nitrogen": float(crop_data.get("nitrogen", 40.0)),
                    "phosphorus": float(crop_data.get("phosphorus", 20.0)),
                    "potassium": float(crop_data.get("potassium", 20.0)),
                    "ph": float(crop_data.get("ph", 6.5)),
                    "moisture": float(crop_data.get("moisture", 30.0))
                }
                user.setdefault("crops", []).append(crop)
                self._write_data(data)
                return crop
        raise ValueError("Farmer user not found.")

    def update_user_crop(self, user_id: str, crop_id: str, update_data: Dict[str, Any]) -> Dict[str, Any]:
        data = self._read_data()
        for email, user in data["users"].items():
            if user["id"] == user_id:
                for idx, c in enumerate(user.get("crops", [])):
                    if c["id"] == crop_id:
                        c.update(update_data)
                        user["crops"][idx] = c
                        self._write_data(data)
                        return c
        raise ValueError("Crop not found.")

    def delete_user_crop(self, user_id: str, crop_id: str) -> bool:
        data = self._read_data()
        for email, user in data["users"].items():
            if user["id"] == user_id:
                initial_len = len(user.get("crops", []))
                user["crops"] = [c for c in user.get("crops", []) if c["id"] != crop_id]
                if len(user["crops"]) < initial_len:
                    self._write_data(data)
                    return True
        return False

    def _sanitize_user(self, user: Dict[str, Any]) -> Dict[str, Any]:
        farmer_id = user.get("farmer_id") or user.get("id")
        return {
            "id": farmer_id,
            "farmer_id": farmer_id,
            "email": user["email"],
            "name": user["name"],
            "phone": user.get("phone", ""),
            "preferred_language": user.get("preferred_language", "hi"),
            "state": user.get("state", "Punjab"),
            "district": user.get("district", "Ludhiana"),
            "farm": user.get("farm") or {
                "farm_name": f"{user.get('name', 'Farmer')}'s Farm",
                "state": user.get("state", "Punjab"),
                "district": user.get("district", "Ludhiana"),
                "total_land_area": 2.0,
                "land_unit": "Acres",
                "primary_soil_type": "Loamy",
                "irrigation_type": "Tube Well",
            },
            "crops": user.get("crops", [])
        }


auth_service = AuthService()
