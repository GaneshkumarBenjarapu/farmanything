"""
Unit and Integration Tests for Crop Disease Detection Module (ResNet50 - 38 Classes).
"""

import io
import pytest
from PIL import Image
from fastapi.testclient import TestClient

from src.api.app import app
from src.services.disease_service import disease_service


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="module", autouse=True)
def ensure_model_loaded():
    disease_service.load_model()


def create_test_image(color=(34, 139, 34), size=(300, 300), format="JPEG") -> bytes:
    """Helper to generate in-memory test image bytes."""
    img = Image.new("RGB", size, color=color)
    buf = io.BytesIO()
    img.save(buf, format=format)
    return buf.getvalue()


def test_model_and_config_loading():
    """Validates that the Hugging Face model and config.json load into memory."""
    assert disease_service.is_loaded is True
    assert disease_service.model is not None
    assert disease_service.image_size == 224
    assert len(disease_service.id2label) == 38
    assert len(disease_service.label2id) == 38

    supported = disease_service.get_supported_crops()
    assert supported["total_classes"] == 38
    assert supported["supported_crops_count"] == 14
    assert "Tomato" in supported["supported_crops"]
    assert "Apple" in supported["supported_crops"]
    assert "Potato" in supported["supported_crops"]


def test_image_preprocessing():
    """Validates RGB conversion, 224x224 resizing, float32 scaling and batch dimension."""
    # Test RGBA image
    rgba_img = Image.new("RGBA", (500, 400), color=(50, 150, 50, 200))
    buf = io.BytesIO()
    rgba_img.save(buf, format="PNG")

    tensor = disease_service.preprocess_image(buf.getvalue())
    assert tensor.shape == (1, 224, 224, 3)
    assert tensor.dtype.name == "float32"
    assert tensor.min() >= 0.0
    assert tensor.max() <= 1.0


def test_classes_endpoint(client):
    """Verifies GET /api/disease-detection/classes and v1 alias."""
    for url in ["/api/disease-detection/classes", "/api/v1/disease-detection/classes"]:
        resp = client.get(url)
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_classes"] == 38
        assert data["supported_crops_count"] == 14
        assert len(data["classes"]) == 38
        assert "Tomato" in data["supported_crops"]
        assert "Rice (Paddy)" in data["unsupported_examples"]
        assert "Wheat" in data["unsupported_examples"]


def test_status_endpoint(client):
    """Verifies GET /api/disease-detection/status returns model health."""
    resp = client.get("/api/disease-detection/status")
    assert resp.status_code == 200
    data = resp.json()
    assert data["model_loaded"] is True
    assert data["model_name"] == "ResNet50"
    assert data["classes_count"] == 38
    assert data["input_size"] == 224


def test_predict_endpoint_valid_leaf(client):
    """Verifies POST /api/disease-detection/predict with valid image."""
    img_bytes = create_test_image(color=(40, 160, 40), size=(320, 240))
    files = {"file": ("test_leaf.jpg", img_bytes, "image/jpeg")}

    resp = client.post("/api/disease-detection/predict", files=files)
    assert resp.status_code == 200
    data = resp.json()

    assert data["success"] is True
    assert "crop" in data
    assert "disease" in data
    assert data["status"] in ["Healthy", "Diseased"]
    assert isinstance(data["confidence"], (int, float))
    assert len(data["top_predictions"]) == 3
    assert data["top_predictions"][0]["rank"] == 1
    assert data["model"] == "ResNet50 (38 Classes)"
    assert "disclaimer" in data
    assert "timestamp" in data


def test_predict_alias_endpoint(client):
    """Verifies POST /api/v1/disease-detection/predict endpoint."""
    img_bytes = create_test_image(color=(120, 80, 40), size=(224, 224))
    files = {"file": ("leaf.png", img_bytes, "image/png")}

    resp = client.post("/api/v1/disease-detection/predict", files=files)
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert len(data["top_predictions"]) == 3


def test_predict_endpoint_empty_file(client):
    """Asserts that uploading 0-byte file returns HTTP 400."""
    files = {"file": ("empty.jpg", b"", "image/jpeg")}
    resp = client.post("/api/disease-detection/predict", files=files)
    assert resp.status_code == 400
    assert "empty" in resp.json()["detail"].lower()


def test_predict_endpoint_invalid_file_format(client):
    """Asserts that uploading text or non-image content returns HTTP 400."""
    files = {"file": ("fake.jpg", b"This is plain text pretending to be a leaf photo", "image/jpeg")}
    resp = client.post("/api/disease-detection/predict", files=files)
    assert resp.status_code == 400
    assert "invalid image" in resp.json()["detail"].lower()


def test_predict_endpoint_large_image(client):
    """Verifies that high-resolution image uploads scale down and predict cleanly."""
    large_img = create_test_image(color=(30, 120, 30), size=(1200, 1200))
    files = {"file": ("large_leaf.jpg", large_img, "image/jpeg")}

    resp = client.post("/api/disease-detection/predict", files=files)
    assert resp.status_code == 200
    assert resp.json()["success"] is True


def test_history_endpoint(client):
    """Verifies GET /api/disease-detection/history returns recent predictions."""
    resp = client.get("/api/disease-detection/history?limit=10")
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert "history" in data
    assert isinstance(data["history"], list)
    if len(data["history"]) > 0:
        first = data["history"][0]
        assert "crop" in first
        assert "disease" in first
        assert "confidence" in first


def test_supported_crops_authoritative_rule():
    """Asserts model does not claim unsupported crops (Rice, Cotton, Banana, Wheat)."""
    supported = disease_service.get_supported_crops()
    all_classes_str = " ".join([c["raw_label"] for c in supported["classes"]]).lower()

    # Rule: Check absent crops are truly absent
    assert "rice" not in all_classes_str
    assert "cotton" not in all_classes_str
    assert "banana" not in all_classes_str
    assert "wheat" not in all_classes_str
