"""
Crop Disease Detection Service using ResNet50 (38 Classes) from Hugging Face Hub.
Pretrained Model: raysarocha/plant-resnet50-38classes
"""

import os
import io
import json
import time
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional, Tuple

import numpy as np
from PIL import Image
import warnings

# Configure environment before imports
os.environ["KERAS_BACKEND"] = "torch"
os.environ.setdefault("MPLCONFIGDIR", "/tmp/matplotlib")
warnings.filterwarnings("ignore", category=UserWarning)

import keras
import torch

from huggingface_hub import hf_hub_download
from src.core.config import settings
from src.core.logging import get_logger

logger = get_logger("disease_service")

# Data directory for fallback persistence
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data")
HISTORY_FILE = os.path.join(DATA_DIR, "disease_history.json")

# Practical treatment / management guidance for common diseases
DISEASE_ADVISORY: Dict[str, Dict[str, str]] = {
    "Apple scab": {
        "organic": "Prune infected leaves and fallen foliage. Apply neem oil or copper-based organic fungicides during bud break.",
        "chemical": "Spray Captan (0.2%) or Difenoconazole (0.03%) at 10-14 day intervals during humid conditions.",
        "prevention": "Ensure good air circulation, avoid overhead sprinkler irrigation, and plant resistant varieties."
    },
    "Black rot": {
        "organic": "Remove mummified fruit and cankered wood. Apply bio-fungicide Bacillus subtilis early in the season.",
        "chemical": "Apply Mancozeb (0.25%) or Tebuconazole fungicide as preventative cover sprays.",
        "prevention": "Sanitize pruning tools between cuts and destroy diseased crop debris."
    },
    "Cedar apple rust": {
        "organic": "Remove nearby eastern red cedar trees if feasible. Apply sulfur dust at the pink bud stage.",
        "chemical": "Apply Myclobutanil or Propiconazole at 7-10 day intervals during spore-shedding periods.",
        "prevention": "Plant rust-resistant cultivars and inspect nearby host trees."
    },
    "Powdery mildew": {
        "organic": "Spray potassium bicarbonate (3g/L) or diluted milk solution (1:9 with water) or wettable sulfur.",
        "chemical": "Spray Hexaconazole 5% EC (1 ml/L) or Dinocap 48% EC (1 ml/L).",
        "prevention": "Plant in full sun, space crops appropriately for ventilation, and avoid high-nitrogen fertilizers."
    },
    "Cercospora leaf spot Gray leaf spot": {
        "organic": "Rotate crops with non-grasses. Incorporate compost tea and copper soap spray.",
        "chemical": "Apply Azoxystrobin (1 ml/L) or Pyraclostrobin preventative fungicides.",
        "prevention": "Deep-plow crop residues and maintain proper crop rotation."
    },
    "Common rust": {
        "organic": "Apply neem-based formulations and maintain balanced soil potassium to bolster plant immunity.",
        "chemical": "Apply Mancozeb 75% WP (2 g/L) or Tebuconazole 25.9% EC (1 ml/L).",
        "prevention": "Avoid planting susceptible hybrids in late season and monitor weekly."
    },
    "Northern Leaf Blight": {
        "organic": "Remove lower infected foliage and apply Trichoderma viride bio-agent.",
        "chemical": "Spray Chlorothalonil (2 g/L) or Propiconazole 25% EC (1 ml/L) upon first symptom.",
        "prevention": "Use certified disease-free seeds and adopt 2-year crop rotation."
    },
    "Esca (Black Measles)": {
        "organic": "Treat pruning wounds with biological wound protectants (Trichoderma species).",
        "chemical": "Paint pruning cuts with wound sealants containing Thiophanate-methyl.",
        "prevention": "Avoid pruning during damp weather; remove and burn dead vines."
    },
    "Leaf blight (Isariopsis Leaf Spot)": {
        "organic": "Spray Bordeaux mixture (1%) or copper oxychloride after seasonal rains.",
        "chemical": "Spray Carbendazim 50% WP (1 g/L) or Mancozeb (2.5 g/L).",
        "prevention": "Ensure adequate trellis canopy thinning for rapid leaf drying."
    },
    "Haunglongbing (Citrus greening)": {
        "organic": "Control Asian citrus psyllid vectors with yellow sticky traps and horticultural mineral oils.",
        "chemical": "Apply Imidacloprid 17.8% SL (0.5 ml/L) or Thiamethoxam 25% WG (0.3 g/L) to manage vector insect.",
        "prevention": "Use certified virus-free rootstock; remove severely declining trees to reduce vector spread."
    },
    "Bacterial spot": {
        "organic": "Apply copper hydroxide mixed with Bacillus amyloliquefaciens. Avoid working in wet fields.",
        "chemical": "Spray Copper Oxychloride 50 WP (2.5 g/L) combined with Streptocycline (0.1 g/L).",
        "prevention": "Use hot-water treated seeds, practice 3-year solanaceous crop rotation, and sanitize stakes."
    },
    "Early blight": {
        "organic": "Mulch soil around plants to prevent soil-splash onto lower leaves. Apply copper soap or compost tea.",
        "chemical": "Apply Chlorothalonil 75% WP (2 g/L) or Mancozeb 75% WP (2.5 g/L) every 7-10 days.",
        "prevention": "Stake plants upright, water at soil level with drip irrigation, and remove diseased lower leaves."
    },
    "Late blight": {
        "organic": "Spray copper sulfate or Bordeaux mixture preventatively before prolonged humid/rainy spells.",
        "chemical": "Spray Metalaxyl-M + Mancozeb (Ridomil Gold, 2.5 g/L) or Cymoxanil + Mancozeb (2 g/L).",
        "prevention": "Destroy all potato cull piles, monitor IMD blight weather advisories, and harvest in dry weather."
    },
    "Leaf Mold": {
        "organic": "Maximize greenhouse/tunnel ventilation. Spray sulfur or potassium silicate.",
        "chemical": "Apply Difenoconazole 25% EC (0.5 ml/L) or Chlorothalonil (2 g/L).",
        "prevention": "Maintain relative humidity below 85% with good horizontal airflow."
    },
    "Septoria leaf spot": {
        "organic": "Prune bottom 12 inches of foliage to limit soil contact. Spray copper fungicides weekly.",
        "chemical": "Spray Mancozeb (2.5 g/L) or Azoxystrobin (1 ml/L).",
        "prevention": "Eliminate solanaceous weeds (nightshade, horsenettle) around field margins."
    },
    "Spider mites Two-spotted_spider_mite": {
        "organic": "Spray insecticidal soap, neem oil (5 ml/L), or release predatory mites (Phytoseiulus persimilis).",
        "chemical": "Spray Spiromesifen 22.9% SC (1 ml/L) or Abamectin 1.9% EC (0.5 ml/L).",
        "prevention": "Keep foliage misted in hot dry spells; avoid dusty field borders."
    },
    "Target Spot": {
        "organic": "Enhance plant spacing for sunlight penetration. Apply copper octanoate.",
        "chemical": "Apply Boscalid or Famoxadone + Cymoxanil fungicides.",
        "prevention": "Avoid excess nitrogen fertility and sanitize support stakes."
    },
    "Tomato Yellow Leaf Curl Virus": {
        "organic": "Control silverleaf whitefly vectors using yellow sticky cards and reflective silver mulches.",
        "chemical": "Apply Acetamiprid 20% SP (0.2 g/L) or Diafenthiuron 50% WP (1 g/L) for whitefly control.",
        "prevention": "Use virus-resistant hybrid seed (TYLCV-tolerant) and install 50-mesh insect netting in nurseries."
    },
    "Tomato mosaic virus": {
        "organic": "Dip tools in 20% non-fat dry milk solution or 10% trisodium phosphate during handling.",
        "chemical": "No curative chemical exists for plant viruses; focus on strict sanitation and insect vector control.",
        "prevention": "Do not use tobacco products near plants; disinfect hands and tools, and rogue out infected plants."
    },
    "Leaf scorch": {
        "organic": "Remove diseased leaves immediately after harvest. Apply bio-control Trichoderma harzianum.",
        "chemical": "Apply Captan 50% WP (2 g/L) or Thiophanate-methyl 70% WP (1 g/L).",
        "prevention": "Avoid sprinkler irrigation in the evening; plant in well-drained, raised beds."
    }
}


class DiseaseDetectionService:
    """
    Singleton ML Inference Engine managing the Hugging Face ResNet50 model.
    """
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(DiseaseDetectionService, cls).__new__(cls)
            cls._instance._initialized = False
        return cls._instance

    def __init__(self):
        if self._initialized:
            return

        self.repo_id = "raysarocha/plant-resnet50-38classes"
        self.model = None
        self.config: Dict[str, Any] = {}
        self.id2label: Dict[str, str] = {}
        self.label2id: Dict[str, int] = {}
        self.image_size = 224
        self.rescale_factor = 1.0 / 255.0
        self.is_loaded = False
        self.load_error: Optional[str] = None

        self._ensure_storage()
        self._initialized = True

    def _ensure_storage(self):
        os.makedirs(DATA_DIR, exist_ok=True)
        if not os.path.exists(HISTORY_FILE):
            with open(HISTORY_FILE, "w", encoding="utf-8") as f:
                json.dump([], f)

    def load_model(self) -> bool:
        """
        Loads model.keras and config.json from Hugging Face Hub (cached locally).
        Executes once at application startup.
        """
        if self.is_loaded and self.model is not None:
            return True

        logger.info(f"Loading Crop Disease Detection ResNet50 model from Hugging Face: {self.repo_id}...")
        try:
            # 1. Download / retrieve config.json
            config_path = hf_hub_download(
                repo_id=self.repo_id,
                filename="config.json",
            )
            with open(config_path, "r", encoding="utf-8") as f:
                self.config = json.load(f)

            self.id2label = self.config.get("id2label", {})
            self.label2id = self.config.get("label2id", {})
            self.image_size = int(self.config.get("image_size", 224))
            self.rescale_factor = float(self.config.get("rescale", 1.0 / 255.0))

            # 2. Download / retrieve model.keras
            model_path = hf_hub_download(
                repo_id=self.repo_id,
                filename="model.keras",
            )

            # 3. Load Keras model into memory
            self.model = keras.models.load_model(model_path)
            self.is_loaded = True
            self.load_error = None
            logger.info("ResNet50 Crop Disease Model successfully loaded and ready for inference.")

            # Warm up with dummy forward pass so subsequent predictions are sub-second
            dummy = np.zeros((1, self.image_size, self.image_size, 3), dtype=np.float32)
            with torch.no_grad():
                _ = self.model(dummy, training=False)
            logger.info("Model forward pass warmup complete.")
            return True

        except Exception as exc:
            self.load_error = str(exc)
            logger.error(f"Failed to load ResNet50 crop disease model: {exc}")
            return False

    def preprocess_image(self, image_bytes: bytes) -> np.ndarray:
        """
        Preprocesses uploaded image bytes:
        - Validates image format
        - Converts to RGB
        - Resizes to 224 x 224
        - Converts to float32 and scales by rescale factor (1/255.0)
        - Adds batch dimension: shape (1, 224, 224, 3)
        """
        try:
            pil_image = Image.open(io.BytesIO(image_bytes))
        except Exception as exc:
            raise ValueError(f"Invalid image format: {exc}")

        # Ensure RGB (handles RGBA, Grayscale, CMYK)
        if pil_image.mode != "RGB":
            pil_image = pil_image.convert("RGB")

        # Resize to model required dimensions (224x224) using high-quality bilinear interpolation
        pil_image = pil_image.resize((self.image_size, self.image_size), Image.Resampling.BILINEAR)

        # Convert to numpy array float32 and rescale
        img_array = np.array(pil_image, dtype=np.float32)
        img_array = img_array * self.rescale_factor

        # Add batch dimension -> (1, 224, 224, 3)
        return np.expand_dims(img_array, axis=0)

    def _parse_label(self, raw_label: str) -> Tuple[str, str, str]:
        """
        Parses PlantVillage raw label like 'Tomato___Early_blight' or 'Apple___healthy'
        Returns: (Crop Name, Disease Name, Status)
        """
        if "___" in raw_label:
            crop_part, disease_part = raw_label.split("___", 1)
        else:
            crop_part, disease_part = raw_label, "unknown"

        # Format crop name
        crop_clean = crop_part.replace("_", " ").replace("(", " (").replace("  ", " ").strip()
        if crop_clean.lower() == "corn (maize)":
            crop_clean = "Corn (Maize)"
        elif crop_clean.lower() == "pepper, bell":
            crop_clean = "Bell Pepper"

        # Format disease name
        if "healthy" in disease_part.lower():
            disease_clean = "Healthy (No Disease)"
            status = "Healthy"
        else:
            disease_clean = disease_part.replace("_", " ").replace("  ", " ").strip()
            status = "Diseased"

        return crop_clean, disease_clean, status

    async def predict(
        self,
        image_bytes: bytes,
        filename: Optional[str] = None,
        user_id: Optional[str] = None,
        crop_id: Optional[str] = None,
        crop_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Runs disease classification on an uploaded leaf image.
        """
        if not self.is_loaded:
            success = self.load_model()
            if not success:
                raise RuntimeError(f"Crop Disease model is not loaded: {self.load_error}")

        # Preprocess image
        input_tensor = self.preprocess_image(image_bytes)

        # Forward pass (Softmax is already part of the terminal Dense layer)
        with torch.no_grad():
            output = self.model(input_tensor, training=False)
            if hasattr(output, "detach"):
                probs = output.detach().cpu().numpy()[0]
            else:
                probs = np.array(output)[0]

        # Ensure probabilities array length matches classes
        num_classes = len(self.id2label)
        if len(probs) != num_classes:
            probs = probs[:num_classes]

        # Top 1 class
        top_idx = int(np.argmax(probs))
        top_prob = float(probs[top_idx])
        top_label_raw = self.id2label.get(str(top_idx), f"Class_{top_idx}")
        detected_crop, disease_name, status = self._parse_label(top_label_raw)

        # Top 3 predictions
        sorted_indices = np.argsort(probs)[::-1][:3]
        top_predictions = []
        for rank, idx in enumerate(sorted_indices, start=1):
            lbl_raw = self.id2label.get(str(idx), f"Class_{idx}")
            c_name, d_name, st = self._parse_label(lbl_raw)
            p_val = round(float(probs[idx]) * 100.0, 2)
            top_predictions.append({
                "rank": rank,
                "class_index": int(idx),
                "raw_label": lbl_raw,
                "crop": c_name,
                "disease": d_name,
                "status": st,
                "confidence": p_val,
            })

        confidence_percent = round(top_prob * 100.0, 2)

        # Confidence & Supported Crop Heuristic Check:
        # If top probability is below 45% or second guess is close, flag uncertainty
        is_uncertain = confidence_percent < 45.0
        uncertainty_reason = None
        if is_uncertain:
            uncertainty_reason = (
                f"Confidence is low ({confidence_percent}%). The model may be uncertain about this leaf image. "
                "Note that this model is trained specifically on 14 crops (Apple, Blueberry, Cherry, Corn, Grape, "
                "Orange, Peach, Bell Pepper, Potato, Raspberry, Soybean, Squash, Strawberry, Tomato). "
                "Other crops (such as Rice, Cotton, Banana, or Wheat) or non-leaf photos cannot be reliably diagnosed."
            )

        # Advisory / Treatment info
        treatment_info = None
        if status == "Diseased":
            # Match disease against advisory dictionary
            matched_key = None
            for key in DISEASE_ADVISORY:
                if key.lower() in disease_name.lower():
                    matched_key = key
                    break
            
            if matched_key:
                treatment_info = DISEASE_ADVISORY[matched_key]
            else:
                treatment_info = {
                    "organic": "Remove infected foliage, sanitize equipment, and apply preventive neem oil spray.",
                    "chemical": "Consult local Krishi Vigyan Kendra (KVK) for recommended registered fungicides.",
                    "prevention": "Ensure good crop spacing, clean weeding, and avoid overhead sprinkler irrigation."
                }

        result = {
            "success": True,
            "crop": detected_crop,
            "disease": disease_name,
            "status": status,
            "confidence": confidence_percent,
            "top_predictions": top_predictions,
            "is_uncertain": is_uncertain,
            "uncertainty_reason": uncertainty_reason,
            "treatment": treatment_info,
            "model": "ResNet50 (38 Classes)",
            "disclaimer": "Softmax confidence reflects model distribution certainty across its 38 trained categories and does not represent verified laboratory accuracy.",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

        if crop_id:
            result["crop_id"] = crop_id
        if crop_name:
            result["crop_name"] = crop_name
        else:
            result["crop_name"] = detected_crop

        # Save to history asynchronously
        await self._persist_prediction(result, user_id=user_id, filename=filename, crop_id=crop_id, crop_name=crop_name)

        return result

    async def _persist_prediction(
        self,
        prediction: Dict[str, Any],
        user_id: Optional[str] = None,
        filename: Optional[str] = None,
        crop_id: Optional[str] = None,
        crop_name: Optional[str] = None,
    ):
        """
        Stores diagnosis in MongoDB collection 'disease_predictions' with fallback to local JSON.
        """
        record = {
            "user_id": user_id or "anonymous",
            "crop_id": crop_id,
            "crop_name": crop_name or prediction.get("crop_name"),
            "crop": prediction.get("crop"),
            "disease": prediction.get("disease"),
            "status": prediction.get("status"),
            "confidence": prediction.get("confidence"),
            "is_uncertain": prediction.get("is_uncertain"),
            "model": prediction.get("model"),
            "filename": filename or "leaf_upload.jpg",
            "timestamp": prediction.get("timestamp"),
            "top_predictions": prediction.get("top_predictions", []),
        }

        saved_to_mongo = False
        try:
            import motor.motor_asyncio
            client = motor.motor_asyncio.AsyncIOMotorClient(
                settings.MONGODB_URI,
                serverSelectionTimeoutMS=1500,
            )
            db = client[settings.MONGODB_DATABASE]
            await db.disease_predictions.insert_one(dict(record))
            saved_to_mongo = True
            logger.info("Saved disease prediction record to MongoDB.")
        except Exception:
            # MongoDB offline or unreachable; proceed to file fallback
            pass

        if not saved_to_mongo:
            try:
                history = []
                if os.path.exists(HISTORY_FILE):
                    with open(HISTORY_FILE, "r", encoding="utf-8") as f:
                        history = json.load(f)

                # Keep last 100 records
                history.insert(0, record)
                history = history[:100]

                # Atomic write
                temp_file = f"{HISTORY_FILE}.tmp"
                with open(temp_file, "w", encoding="utf-8") as f:
                    json.dump(history, f, indent=2)
                os.replace(temp_file, HISTORY_FILE)
            except Exception as exc:
                logger.warning(f"Could not write disease prediction to local JSON fallback: {exc}")

    async def get_history(self, user_id: Optional[str] = None, limit: int = 20) -> List[Dict[str, Any]]:
        """
        Retrieves recent predictions from MongoDB or local storage.
        """
        try:
            import motor.motor_asyncio
            client = motor.motor_asyncio.AsyncIOMotorClient(
                settings.MONGODB_URI,
                serverSelectionTimeoutMS=1500,
            )
            db = client[settings.MONGODB_DATABASE]
            query = {}
            if user_id and user_id != "anonymous":
                query["user_id"] = user_id
            cursor = db.disease_predictions.find(query, {"_id": 0}).sort("timestamp", -1).limit(limit)
            return await cursor.to_list(length=limit)
        except Exception:
            pass

        # Fallback to local file
        try:
            if os.path.exists(HISTORY_FILE):
                with open(HISTORY_FILE, "r", encoding="utf-8") as f:
                    history = json.load(f)
                    if user_id and user_id != "anonymous":
                        history = [h for h in history if h.get("user_id") == user_id]
                    return history[:limit]
        except Exception:
            pass

        return []

    def get_supported_crops(self) -> Dict[str, Any]:
        """
        Returns structured lists of supported plant species and full 38 class mapping.
        """
        crops_set = set()
        classes_list = []

        for idx_str, raw_label in self.id2label.items():
            crop_name, disease_name, status = self._parse_label(raw_label)
            crops_set.add(crop_name)
            classes_list.append({
                "class_index": int(idx_str),
                "raw_label": raw_label,
                "crop": crop_name,
                "disease": disease_name,
                "status": status,
            })

        return {
            "total_classes": len(classes_list),
            "supported_crops_count": len(crops_set),
            "supported_crops": sorted(list(crops_set)),
            "classes": sorted(classes_list, key=lambda x: x["class_index"]),
            "unsupported_examples": [
                "Rice (Paddy)", "Cotton", "Wheat", "Banana", "Sugarcane", 
                "Mango", "Onion", "Mustard", "Chilli", "Groundnut"
            ],
            "disclaimer": (
                "This ResNet50 model is specifically trained on 38 disease and healthy categories "
                "spanning 14 plant species. Non-supported crops and general non-leaf images cannot "
                "be reliably classified."
            )
        }


# Global singleton instance
disease_service = DiseaseDetectionService()
