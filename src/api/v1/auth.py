from fastapi import APIRouter, HTTPException, Header, Depends
from pydantic import BaseModel
from typing import Optional, Dict, Any
from src.services.auth_service import auth_service
from src.services.email_service import email_service

router = APIRouter()


class RegisterRequest(BaseModel):
    email: str
    password: str
    confirm_password: Optional[str] = None
    name: str
    phone: Optional[str] = ""
    state: Optional[str] = "Punjab"
    district: Optional[str] = "Ludhiana"


class LoginRequest(BaseModel):
    email: str
    password: str


class ForgotPasswordRequest(BaseModel):
    email: str


class VerifyOtpRequest(BaseModel):
    email: str
    otp: str


class ResendOtpRequest(BaseModel):
    email: str


class GoogleAuthRequest(BaseModel):
    credential: str


def get_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header.")
    token = authorization.split(" ")[1]
    user = auth_service.verify_jwt_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Session expired or invalid token.")
    return user


def get_current_user_optional(authorization: Optional[str] = Header(None)) -> Optional[Dict[str, Any]]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ")[1]
    return auth_service.verify_jwt_token(token)


@router.post("/auth/login")
async def login(req: LoginRequest):
    """Direct email & password authentication."""
    if not req.email or not req.password:
        raise HTTPException(status_code=400, detail="Email and password are required.")
    success, message, token, user = auth_service.authenticate_user(req.email, req.password)
    if not success:
        raise HTTPException(status_code=401, detail=message)
    return {
        "success": True,
        "message": message,
        "token": token,
        "user": user
    }


@router.post("/auth/logout")
async def logout(user: Dict[str, Any] = Depends(get_current_user)):
    """Logs out the authenticated user."""
    return {
        "success": True,
        "message": "Successfully logged out."
    }


@router.post("/auth/forgot-password")
async def forgot_password(req: ForgotPasswordRequest):
    """Handles password reset request or guidance."""
    if not req.email or "@" not in req.email:
        raise HTTPException(status_code=400, detail="Please provide a valid email address.")
    success, msg = auth_service.request_password_reset(req.email)
    return {
        "success": success,
        "message": msg
    }


@router.post("/auth/register")
async def register(req: RegisterRequest):
    if req.confirm_password is not None and req.confirm_password != req.password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")
    try:
        user = auth_service.register_user(
            email=req.email,
            password=req.password,
            name=req.name,
            phone=req.phone,
            state=req.state,
            district=req.district,
        )
        token = auth_service.create_jwt_token(user)
        # Attempt to dispatch initial verification OTP if SMTP configured
        success, msg = auth_service.request_login_otp(req.email, req.password)
        if not success:
            return {
                "success": True,
                "message": f"Account created! Note: {msg}",
                "token": token,
                "user": user,
                "otp_required": False
            }

        return {
            "success": True,
            "message": "Account created. A 6-digit verification code has been sent to your email.",
            "token": token,
            "user": user,
            "otp_required": True
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Registration error: {str(e)}")


@router.post("/auth/login-request")
async def login_request(req: LoginRequest):
    success, message = auth_service.request_login_otp(req.email, req.password)
    if not success:
        raise HTTPException(status_code=400, detail=message)
    return {
        "success": True,
        "message": message,
        "otp_required": True
    }


@router.post("/auth/verify-otp")
async def verify_otp(req: VerifyOtpRequest):
    success, message, token, user = auth_service.verify_login_otp(req.email, req.otp)
    if not success:
        raise HTTPException(status_code=400, detail=message)
    return {
        "success": True,
        "message": message,
        "token": token,
        "user": user
    }


@router.post("/auth/resend-otp")
async def resend_otp(req: ResendOtpRequest):
    success, message = auth_service.resend_otp(req.email)
    if not success:
        raise HTTPException(status_code=400, detail=message)
    return {
        "success": True,
        "message": message
    }


@router.post("/auth/google")
async def google_auth(req: GoogleAuthRequest):
    try:
        token, user = await auth_service.verify_google_credential(req.credential)
        return {
            "success": True,
            "token": token,
            "user": user
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Google authentication failed: {str(e)}")


@router.get("/auth/status")
async def auth_status():
    """Returns status of real email and auth services."""
    return {
        "smtp_configured": email_service.is_smtp_configured(),
        "smtp_host": email_service.smtp_host,
        "smtp_from": email_service.from_email
    }


@router.get("/auth/me")
async def get_me(user: Dict[str, Any] = Depends(get_current_user)):
    return {
        "success": True,
        "user": user
    }
