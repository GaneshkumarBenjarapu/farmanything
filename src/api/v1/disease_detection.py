"""
REST Endpoints for Crop Disease Detection using ResNet50 (38 Classes).
"""

from fastapi import APIRouter, File, UploadFile, HTTPException, Depends, Header, Form
from typing import Optional, List, Dict, Any
import jwt

from src.core.config import settings
from src.core.logging import get_logger
from src.services.auth_service import auth_service
from src.services.disease_service import disease_service
from src.services.farmer_repository import farmer_repository
from src.utils.crop_mappings import check_disease_support

logger = get_logger("disease_detection_api")

router = APIRouter(tags=["Crop Disease Detection"])


def get_current_user_optional(authorization: Optional[str] = Header(None)) -> Optional[str]:
    """
    Extracts farmer user ID from Bearer JWT token if present.
    Reuses centralized auth_service token verification.
    """
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ")[1]
    user = auth_service.verify_jwt_token(token)
    if user:
        return user.get("id") or user.get("farmer_id")
    return None


@router.post("/predict")
async def predict_crop_disease(
    file: UploadFile = File(...),
    crop_id: Optional[str] = Form(None),
    user_id: Optional[str] = Depends(get_current_user_optional),
) -> Dict[str, Any]:
    """
    Classifies crop leaf disease from an uploaded leaf image file.
    Accepts: JPEG, PNG, WEBP, or standard image formats.
    """
    # 1. Validate file presence & filename
    if not file or not file.filename:
        raise HTTPException(status_code=400, detail="No image file provided for disease analysis.")

    # 2. Validate MIME type
    content_type = file.content_type or ""
    allowed_types = ["image/jpeg", "image/png", "image/webp", "image/jpg", "application/octet-stream"]
    if not any(content_type.startswith(t.split("/")[0]) for t in allowed_types) and not file.filename.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{content_type}'. Please upload a valid leaf image (JPEG, PNG, or WEBP)."
        )

    # 3. Read image bytes
    try:
        image_bytes = await file.read()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to read image stream: {exc}")

    if len(image_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty (0 bytes).")

    # Limit to 15 MB to prevent DOS
    if len(image_bytes) > 15 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image file exceeds maximum allowable size (15 MB).")

    # 4. Verify crop ownership if crop_id is supplied and user is authenticated
    compat_note = None
    crop_name = None
    farmer_id = (user_id.get("id") or user_id.get("farmer_id")) if isinstance(user_id, dict) else user_id

    if crop_id and farmer_id:
        crop = await farmer_repository.get_crop(farmer_id, crop_id)
        if not crop:
            raise HTTPException(status_code=404, detail="Crop not found or you do not have permission to access it.")
        crop_name = crop.get("crop_name") or crop.get("commodity")
        comm = crop.get("commodity") or crop.get("crop_name") or ""
        is_supported, note = check_disease_support(comm)
        if not is_supported:
            compat_note = note

    # 5. Execute prediction
    try:
        result = await disease_service.predict(
            image_bytes=image_bytes,
            filename=file.filename,
            user_id=farmer_id,
            crop_id=crop_id,
            crop_name=crop_name,
        )
        if compat_note and isinstance(result, dict):
            result["model_compatibility_note"] = compat_note
        if crop_id and isinstance(result, dict):
            result["crop_id"] = crop_id
        if crop_name and isinstance(result, dict):
            result["crop_name"] = crop_name
        return result
    except HTTPException:
        raise
    except ValueError as val_err:
        raise HTTPException(status_code=400, detail=f"Invalid image: {str(val_err)}")
    except Exception as exc:
        logger.error(f"Prediction failed: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Inference error during leaf disease diagnosis: {str(exc)}")


@router.get("/classes")
async def get_supported_classes() -> Dict[str, Any]:
    """
    Returns the authoritative list of 38 classes, 14 supported crops, and unsupported crop notices.
    """
    return disease_service.get_supported_crops()


@router.get("/history")
async def get_disease_history(
    user_id: Optional[str] = Depends(get_current_user_optional),
    limit: int = 20,
) -> Dict[str, Any]:
    """
    Retrieves recent leaf diagnosis history for the authenticated farmer (or all recent if guest).
    """
    farmer_id = (user_id.get("id") or user_id.get("farmer_id")) if isinstance(user_id, dict) else user_id
    history = await disease_service.get_history(user_id=farmer_id, limit=limit)
    return {
        "success": True,
        "count": len(history),
        "history": history
    }


@router.get("/status")
async def get_disease_service_status() -> Dict[str, Any]:
    """
    Returns the operational health and loading status of the ResNet50 model.
    """
    return {
        "model_loaded": disease_service.is_loaded,
        "model_name": "ResNet50",
        "repo_id": disease_service.repo_id,
        "input_size": disease_service.image_size,
        "classes_count": len(disease_service.id2label),
        "backend": "torch",
        "error": disease_service.load_error,
    }
